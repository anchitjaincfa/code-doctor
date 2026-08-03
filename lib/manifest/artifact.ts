import { createPrivateKey, createPublicKey, sign, verify } from "node:crypto";
import { canonicalize, sha256Hex, type JcsValue } from "./canonical";
import {
  assertShareablePublicationAllowed,
  verifyWellKnownChallenge,
  type DomainControlProof,
  type WellKnownAdapter,
} from "./domain-proof";
import {
  publicKeyFingerprint,
  type VerificationKeyHistory,
  type VerificationKeyRecord,
} from "./keys";

export const MAX_ARTIFACT_AGE_MS = 7 * 24 * 60 * 60 * 1_000;

export interface ArtifactManifest {
  readonly schemaVersion: 1;
  readonly artifactId: string;
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly subject: {
    readonly hostname: string;
    readonly authorization?: DomainControlProof;
  };
  readonly observation: JcsValue;
}

export interface SignedArtifact<TManifest extends ArtifactManifest = ArtifactManifest> {
  readonly manifest: TManifest;
  readonly integrity: {
    readonly algorithm: "SHA-256";
    readonly digest: string;
  };
  readonly signature: {
    readonly algorithm: "Ed25519";
    readonly kid: string;
    readonly value: string;
  };
}

export interface VerificationVerdict {
  readonly status: "PASS" | "FAIL" | "INCONCLUSIVE";
  readonly reason: string;
}

export interface ArtifactVerification {
  readonly integrity: VerificationVerdict;
  readonly signatureAndKey: VerificationVerdict;
  readonly freshness: VerificationVerdict;
  readonly subjectAuthorization: VerificationVerdict;
  readonly caveat: "A valid signature proves artifact origin and integrity, not application security. Revocation is not supported.";
}

function parseExactInstant(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value ? milliseconds : null;
}

function keyCoversInstant(key: VerificationKeyRecord, issuedAt: number): boolean {
  const notBefore = parseExactInstant(key.notBefore);
  const notAfter = key.notAfter ? parseExactInstant(key.notAfter) : null;
  return notBefore !== null && issuedAt >= notBefore && (!key.notAfter || (notAfter !== null && issuedAt <= notAfter));
}

export function signArtifact<TManifest extends ArtifactManifest>(
  manifest: TManifest,
  configuration: { readonly kid: string; readonly privateKeyPkcs8Base64: string },
): SignedArtifact<TManifest> {
  const canonical = canonicalize(manifest);
  const key = createPrivateKey({
    key: Buffer.from(configuration.privateKeyPkcs8Base64, "base64"),
    format: "der",
    type: "pkcs8",
  });
  return {
    manifest,
    integrity: { algorithm: "SHA-256", digest: sha256Hex(canonical) },
    signature: {
      algorithm: "Ed25519",
      kid: configuration.kid,
      value: sign(null, Buffer.from(canonical, "utf8"), key).toString("base64url"),
    },
  };
}

export async function mintShareableArtifact<TManifest extends ArtifactManifest>(
  manifest: TManifest,
  configuration: { readonly kid: string; readonly privateKeyPkcs8Base64: string },
  proofAdapter: WellKnownAdapter,
): Promise<SignedArtifact<TManifest>> {
  const issuedAt = parseExactInstant(manifest.issuedAt);
  const expiresAt = parseExactInstant(manifest.expiresAt);
  if (issuedAt === null || expiresAt === null || expiresAt <= issuedAt || expiresAt - issuedAt > MAX_ARTIFACT_AGE_MS) {
    throw new TypeError("Shareable artifacts require exact UTC timestamps and an expiry no later than seven days.");
  }
  const proof = manifest.subject.authorization;
  assertShareablePublicationAllowed(manifest.subject.hostname, proof, manifest.issuedAt);
  const reverified = await verifyWellKnownChallenge({
    hostname: manifest.subject.hostname,
    expectedChallenge: proof.challenge,
    adapter: proofAdapter,
  });
  if (!reverified) {
    throw new TypeError("Domain proof must be re-observed at the exact well-known URL during publication.");
  }
  return signArtifact(manifest, configuration);
}

function inspectSubjectAuthorization(manifest: Record<string, unknown>): VerificationVerdict {
  const subject = manifest.subject;
  if (!subject || typeof subject !== "object") {
    return { status: "FAIL", reason: "Manifest subject is missing." };
  }
  const record = subject as Record<string, unknown>;
  const hostname = record.hostname;
  const proof = record.authorization;
  if (typeof hostname !== "string" || !proof || typeof proof !== "object") {
    return { status: "FAIL", reason: "No signed domain-control proof is attached to the subject." };
  }
  try {
    assertShareablePublicationAllowed(
      hostname,
      proof as unknown as DomainControlProof,
      String(manifest.issuedAt ?? ""),
    );
    return { status: "PASS", reason: "Signed artifact records exact-subject proof valid when it was issued." };
  } catch {
    return { status: "FAIL", reason: "Subject proof is absent, mismatched, malformed, or not valid at issuance." };
  }
}

export function verifyArtifact(
  artifact: unknown,
  keyHistory: VerificationKeyHistory,
  now = new Date(),
): ArtifactVerification {
  const fail = (reason: string): VerificationVerdict => ({ status: "FAIL", reason });
  const record = artifact && typeof artifact === "object" ? artifact as Record<string, unknown> : {};
  const manifest = record.manifest && typeof record.manifest === "object"
    ? record.manifest as Record<string, unknown>
    : {};
  const integrityRecord = record.integrity && typeof record.integrity === "object"
    ? record.integrity as Record<string, unknown>
    : {};
  const signatureRecord = record.signature && typeof record.signature === "object"
    ? record.signature as Record<string, unknown>
    : {};

  let canonical: string | null = null;
  try {
    canonical = canonicalize(record.manifest);
  } catch {
    canonical = null;
  }

  const expectedDigest = canonical === null ? null : sha256Hex(canonical);
  const integrity: VerificationVerdict =
    integrityRecord.algorithm === "SHA-256" &&
    typeof integrityRecord.digest === "string" &&
    expectedDigest === integrityRecord.digest
      ? { status: "PASS", reason: "Manifest canonical bytes match the declared SHA-256 digest." }
      : fail("Manifest structure or SHA-256 digest does not match.");

  let signatureAndKey: VerificationVerdict;
  const key = keyHistory.keys.find((candidate) => candidate.kid === signatureRecord.kid);
  const issuedAt = parseExactInstant(manifest.issuedAt);
  if (!canonical || signatureRecord.algorithm !== "Ed25519" || typeof signatureRecord.value !== "string") {
    signatureAndKey = fail("Signature envelope is malformed.");
  } else if (!key) {
    signatureAndKey = { status: "INCONCLUSIVE", reason: "Signing key is not present in the supplied key history." };
  } else if (
    issuedAt === null ||
    !keyCoversInstant(key, issuedAt) ||
    publicKeyFingerprint(key.publicKeySpkiBase64) !== key.fingerprintSha256
  ) {
    signatureAndKey = fail("Signing key metadata does not cover the artifact or its fingerprint is inconsistent.");
  } else {
    try {
      const publicKey = createPublicKey({
        key: Buffer.from(key.publicKeySpkiBase64, "base64"),
        format: "der",
        type: "spki",
      });
      signatureAndKey = verify(
        null,
        Buffer.from(canonical, "utf8"),
        publicKey,
        Buffer.from(signatureRecord.value, "base64url"),
      )
        ? { status: "PASS", reason: "Ed25519 signature matches a historically valid key." }
        : fail("Ed25519 signature does not match.");
    } catch {
      signatureAndKey = fail("Signing key or signature could not be decoded.");
    }
  }

  const expiresAt = parseExactInstant(manifest.expiresAt);
  const freshness: VerificationVerdict =
    issuedAt !== null &&
    expiresAt !== null &&
    expiresAt > issuedAt &&
    expiresAt - issuedAt <= MAX_ARTIFACT_AGE_MS &&
    now.getTime() >= issuedAt &&
    now.getTime() <= expiresAt
      ? { status: "PASS", reason: "Artifact is within its signed seven-day-or-shorter validity window." }
      : fail("Artifact is premature, expired, malformed, or exceeds the seven-day validity limit.");

  return {
    integrity,
    signatureAndKey,
    freshness,
    subjectAuthorization: inspectSubjectAuthorization(manifest),
    caveat: "A valid signature proves artifact origin and integrity, not application security. Revocation is not supported.",
  };
}
