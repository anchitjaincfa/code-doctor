import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  createDomainChallenge,
  domainVerificationUrl,
  mintShareableArtifact,
  proveDomainControl,
  publicKeyFingerprint,
  signArtifact,
  verifyArtifact,
  type ArtifactManifest,
  type DomainControlProof,
  type VerificationKeyHistory,
  type WellKnownAdapter,
} from "@/lib/manifest";

const issued = new Date("2026-08-03T01:00:00.000Z");
const proofExpiry = "2026-08-03T01:15:00.000Z";
const artifactExpiry = "2026-08-10T01:00:00.000Z";
const nonce = "0123456789abcdef0123456789abcdef";
const hmacSecret = "0123456789abcdef0123456789abcdef";
const pair = generateKeyPairSync("ed25519");
const privateKeyPkcs8Base64 = pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
const publicKeySpkiBase64 = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64");
const signing = { kid: "launch-2026-08", privateKeyPkcs8Base64, domainProofHmacSecret: hmacSecret };
const keyHistory: VerificationKeyHistory = {
  version: 1,
  revocationSupported: false,
  keys: [{
    kid: signing.kid,
    algorithm: "Ed25519",
    publicKeySpkiBase64,
    fingerprintSha256: publicKeyFingerprint(publicKeySpkiBase64),
    notBefore: "2026-08-03T00:00:00.000Z",
  }],
};

function manifest(proof?: DomainControlProof, expiresAt = artifactExpiry): ArtifactManifest {
  return {
    schemaVersion: 1,
    artifactId: "artifact_0123456789",
    issuedAt: issued.toISOString(),
    expiresAt,
    subject: { hostname: "customer.example.com", ...(proof ? { authorization: proof } : {}) },
    observation: { provenance: "allowlisted-live", status: 200, headerNames: ["content-type"] },
  };
}

function adapterFor(proof: DomainControlProof): WellKnownAdapter {
  return async (url) => ({
    status: 200,
    body: proof.challenge,
    finalUrl: url,
    contentType: "text/plain",
  });
}

async function makeProof(): Promise<{ proof: DomainControlProof; adapter: ReturnType<typeof vi.fn<WellKnownAdapter>> }> {
  const expected = createDomainChallenge({
    hostname: "customer.example.com",
    nonce,
    expiresAt: proofExpiry,
    hmacSecret,
  });
  const adapter = vi.fn<WellKnownAdapter>(async (url) => ({
    status: 200,
    body: expected,
    finalUrl: url,
    contentType: "text/plain; charset=utf-8",
  }));
  const proof = await proveDomainControl({
    hostname: "customer.example.com",
    nonce,
    expiresAt: proofExpiry,
    hmacSecret,
    adapter,
    now: issued,
  });
  return { proof, adapter };
}

describe("domain proof publication gate", () => {
  it("derives a deterministic HMAC challenge and requires an exact well-known response", async () => {
    expect(createDomainChallenge({ hostname: "customer.example.com", nonce, expiresAt: proofExpiry, hmacSecret }))
      .toBe(createDomainChallenge({ hostname: "customer.example.com", nonce, expiresAt: proofExpiry, hmacSecret }));
    expect(domainVerificationUrl("customer.example.com"))
      .toBe("https://customer.example.com/.well-known/code-doctor-domain-verification.txt");

    const { proof, adapter } = await makeProof();
    const artifact = await mintShareableArtifact(manifest(proof), signing, adapter);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(verifyArtifact(artifact, keyHistory, new Date("2026-08-03T02:00:00.000Z")).subjectAuthorization.status)
      .toBe("PASS");
  });

  it("refuses minting without proof or when publication re-check is not exact", async () => {
    await expect(mintShareableArtifact(
      manifest(),
      signing,
      async (url) => ({ status: 200, body: "anything", finalUrl: url }),
    )).rejects.toMatchObject({ code: "DOMAIN_PROOF_REQUIRED" });

    const { proof } = await makeProof();
    await expect(mintShareableArtifact(
      manifest(proof),
      signing,
      async (url) => ({ status: 200, body: `${proof.challenge}\n`, finalUrl: url }),
    )).rejects.toThrow("re-observed");

    const uppercase = structuredClone(manifest(proof)) as unknown as {
      subject: { hostname: string; authorization: DomainControlProof };
    };
    uppercase.subject.hostname = "CUSTOMER.EXAMPLE.COM";
    await expect(mintShareableArtifact(uppercase as unknown as ArtifactManifest, signing, adapterFor(proof)))
      .rejects.toMatchObject({ code: "DOMAIN_PROOF_REQUIRED" });

    const overlongProof = { ...proof, expiresAt: "2026-08-03T02:00:00.000Z" };
    await expect(mintShareableArtifact(manifest(overlongProof), signing, adapterFor(overlongProof)))
      .rejects.toMatchObject({ code: "DOMAIN_PROOF_REQUIRED" });
  });
});

describe("signed artifact verification", () => {
  it("passes four independent verdicts for an intact, fresh, authorized artifact", async () => {
    const { proof, adapter } = await makeProof();
    const artifact = await mintShareableArtifact(manifest(proof), signing, adapter);
    const result = verifyArtifact(artifact, keyHistory, new Date("2026-08-04T01:00:00.000Z"));
    expect(result.integrity.status).toBe("PASS");
    expect(result.signatureAndKey.status).toBe("PASS");
    expect(result.freshness.status).toBe("PASS");
    expect(result.subjectAuthorization.status).toBe("PASS");
    expect(result.caveat).toContain("not application security");
    expect(result.caveat).toContain("Revocation is not supported");
  });

  it("detects a one-bit-equivalent manifest mutation", async () => {
    const { proof, adapter } = await makeProof();
    const artifact = await mintShareableArtifact(manifest(proof), signing, adapter);
    const mutated = structuredClone(artifact) as unknown as {
      manifest: { observation: { status: number } };
    };
    mutated.manifest.observation.status = 201;
    const result = verifyArtifact(mutated, keyHistory, new Date("2026-08-04T01:00:00.000Z"));
    expect(result.integrity.status).toBe("FAIL");
    expect(result.signatureAndKey.status).toBe("FAIL");
  });

  it("separates digest, signature/key, freshness, and subject verdicts", async () => {
    const { proof, adapter } = await makeProof();
    const artifact = await mintShareableArtifact(manifest(proof), signing, adapter);
    const digestTampered = structuredClone(artifact) as unknown as {
      integrity: { digest: string };
    };
    digestTampered.integrity.digest = "0".repeat(64);
    const result = verifyArtifact(digestTampered, keyHistory, new Date("2026-08-04T01:00:00.000Z"));
    expect(result.integrity.status).toBe("FAIL");
    expect(result.signatureAndKey.status).toBe("PASS");
    expect(result.freshness.status).toBe("PASS");
    expect(result.subjectAuthorization.status).toBe("PASS");
  });

  it("fails a wrong key while retaining independent integrity", async () => {
    const { proof, adapter } = await makeProof();
    const artifact = await mintShareableArtifact(manifest(proof), signing, adapter);
    const wrongPair = generateKeyPairSync("ed25519");
    const wrongPublic = wrongPair.publicKey.export({ format: "der", type: "spki" }).toString("base64");
    const wrongHistory: VerificationKeyHistory = {
      version: 1,
      revocationSupported: false,
      keys: [{ ...keyHistory.keys[0], publicKeySpkiBase64: wrongPublic, fingerprintSha256: publicKeyFingerprint(wrongPublic) }],
    };
    const result = verifyArtifact(artifact, wrongHistory, new Date("2026-08-04T01:00:00.000Z"));
    expect(result.integrity.status).toBe("PASS");
    expect(result.signatureAndKey.status).toBe("FAIL");
  });

  it("marks expired and over-seven-day records stale", async () => {
    const { proof, adapter } = await makeProof();
    const shortArtifact = await mintShareableArtifact(
      manifest(proof, "2026-08-03T01:05:00.000Z"),
      signing,
      adapter,
    );
    const expired = verifyArtifact(shortArtifact, keyHistory, new Date("2026-08-03T01:06:00.000Z"));
    expect(expired.freshness.status).toBe("FAIL");
    expect(expired.signatureAndKey.status).toBe("PASS");

    const tooLong = structuredClone(shortArtifact) as unknown as {
      manifest: { expiresAt: string };
    };
    tooLong.manifest.expiresAt = "2026-08-10T01:00:00.001Z";
    expect(verifyArtifact(tooLong, keyHistory, issued).freshness.status).toBe("FAIL");
  });

  it("binds the signature to key id and artifact context", async () => {
    const { proof, adapter } = await makeProof();
    const artifact = await mintShareableArtifact(manifest(proof), signing, adapter);
    const changedKid = structuredClone(artifact) as unknown as { signature: { kid: string } };
    changedKid.signature.kid = "different-key";
    expect(verifyArtifact(changedKid, keyHistory, new Date("2026-08-04T01:00:00.000Z")).signatureAndKey.status)
      .toBe("INCONCLUSIVE");
  });
});
