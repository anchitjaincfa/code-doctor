import { createHash, createPublicKey } from "node:crypto";

export interface VerificationKeyRecord {
  readonly kid: string;
  readonly algorithm: "Ed25519";
  readonly publicKeySpkiBase64: string;
  readonly fingerprintSha256: string;
  readonly notBefore: string;
  readonly notAfter?: string;
}

export interface VerificationKeyHistory {
  readonly version: 1;
  readonly keys: readonly VerificationKeyRecord[];
  readonly revocationSupported: false;
}

export function publicKeyFingerprint(publicKeySpkiBase64: string): string {
  const key = createPublicKey({
    key: Buffer.from(publicKeySpkiBase64, "base64"),
    format: "der",
    type: "spki",
  });
  const spki = key.export({ format: "der", type: "spki" });
  return createHash("sha256").update(spki).digest("hex");
}

export function loadVerificationKeyHistory(environment: NodeJS.ProcessEnv = process.env): VerificationKeyHistory {
  const publicKey = environment.CODE_DOCTOR_ED25519_PUBLIC_KEY_SPKI_BASE64;
  const kid = environment.CODE_DOCTOR_SIGNING_KEY_ID;
  const notBefore = environment.CODE_DOCTOR_SIGNING_KEY_NOT_BEFORE;
  if (!publicKey || !kid || !notBefore) {
    return { version: 1, keys: [], revocationSupported: false };
  }

  let fingerprintSha256: string;
  try {
    fingerprintSha256 = publicKeyFingerprint(publicKey);
  } catch {
    return { version: 1, keys: [], revocationSupported: false };
  }

  const record: VerificationKeyRecord = {
    kid,
    algorithm: "Ed25519",
    publicKeySpkiBase64: publicKey,
    fingerprintSha256,
    notBefore,
    ...(environment.CODE_DOCTOR_SIGNING_KEY_NOT_AFTER
      ? { notAfter: environment.CODE_DOCTOR_SIGNING_KEY_NOT_AFTER }
      : {}),
  };
  return { version: 1, keys: [record], revocationSupported: false };
}

export function loadSigningConfiguration(environment: NodeJS.ProcessEnv = process.env): {
  readonly kid: string;
  readonly privateKeyPkcs8Base64: string;
  readonly domainProofHmacSecret: string;
} {
  const kid = environment.CODE_DOCTOR_SIGNING_KEY_ID;
  const privateKeyPkcs8Base64 = environment.CODE_DOCTOR_ED25519_PRIVATE_KEY_PKCS8_BASE64;
  const domainProofHmacSecret = environment.CODE_DOCTOR_DOMAIN_PROOF_HMAC_SECRET;
  if (!kid || !privateKeyPkcs8Base64 || !domainProofHmacSecret) {
    throw new Error("Signing is unavailable: server-side Ed25519 key configuration is incomplete.");
  }
  return { kid, privateKeyPkcs8Base64, domainProofHmacSecret };
}
