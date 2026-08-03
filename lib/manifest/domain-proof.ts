import { createHmac } from "node:crypto";
import { normalizeTarget } from "@/lib/acquisition/policy";
import { AcquisitionFailure } from "@/lib/acquisition/types";

export const DOMAIN_PROOF_VERSION = "code-doctor-domain-proof-v1";
export const WELL_KNOWN_PATH = "/.well-known/code-doctor-domain-verification.txt";
export const MAX_CHALLENGE_LIFETIME_MS = 15 * 60 * 1_000;

export interface DomainControlProof {
  readonly method: "WELL_KNOWN_HMAC_V1";
  readonly hostname: string;
  readonly nonce: string;
  readonly challenge: string;
  readonly verificationUrl: string;
  readonly verifiedAt: string;
  readonly expiresAt: string;
}

export interface WellKnownResponse {
  readonly status: number;
  readonly body: string;
  readonly finalUrl: string;
  readonly contentType?: string;
}

export type WellKnownAdapter = (url: string) => Promise<WellKnownResponse>;

function normalizeHostname(raw: string): string {
  if (raw.includes("/") || raw.includes("@") || raw.includes(":") || raw.includes("#") || raw.includes("?")) {
    throw new AcquisitionFailure("INVALID_INPUT", "Domain proof requires a bare DNS hostname.", "REFUSED");
  }
  return normalizeTarget(`https://${raw}/`).hostname;
}

function parseTimestamp(value: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds) || new Date(milliseconds).toISOString() !== value) {
    throw new AcquisitionFailure("INVALID_INPUT", "Proof timestamps must be exact RFC 3339 UTC instants.", "REFUSED");
  }
  return milliseconds;
}

export function domainVerificationUrl(hostname: string): string {
  return `https://${normalizeHostname(hostname)}${WELL_KNOWN_PATH}`;
}

export function createDomainChallenge(input: {
  readonly hostname: string;
  readonly nonce: string;
  readonly expiresAt: string;
  readonly hmacSecret: string;
}): string {
  const hostname = normalizeHostname(input.hostname);
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(input.nonce)) {
    throw new AcquisitionFailure("INVALID_INPUT", "Challenge nonce format is invalid.", "REFUSED");
  }
  if (input.hmacSecret.length < 32) {
    throw new AcquisitionFailure("INVALID_INPUT", "Domain-proof HMAC secret must be at least 32 characters.", "REFUSED");
  }
  parseTimestamp(input.expiresAt);
  const message = [DOMAIN_PROOF_VERSION, hostname, input.nonce, input.expiresAt].join("\n");
  const mac = createHmac("sha256", input.hmacSecret).update(message).digest("base64url");
  return `${DOMAIN_PROOF_VERSION}.${input.nonce}.${mac}`;
}

export async function verifyWellKnownChallenge(input: {
  readonly hostname: string;
  readonly expectedChallenge: string;
  readonly adapter: WellKnownAdapter;
}): Promise<boolean> {
  const expectedUrl = domainVerificationUrl(input.hostname);
  const response = await input.adapter(expectedUrl);
  return (
    response.status === 200 &&
    response.finalUrl === expectedUrl &&
    response.body === input.expectedChallenge &&
    response.body.length <= 512 &&
    (!response.contentType || response.contentType.toLowerCase().startsWith("text/plain"))
  );
}

export async function proveDomainControl(input: {
  readonly hostname: string;
  readonly nonce: string;
  readonly expiresAt: string;
  readonly hmacSecret: string;
  readonly adapter: WellKnownAdapter;
  readonly now?: Date;
}): Promise<DomainControlProof> {
  const now = input.now ?? new Date();
  const expiresAt = parseTimestamp(input.expiresAt);
  if (expiresAt <= now.getTime() || expiresAt - now.getTime() > MAX_CHALLENGE_LIFETIME_MS) {
    throw new AcquisitionFailure("INVALID_INPUT", "Challenge must expire within fifteen minutes.", "REFUSED");
  }
  const hostname = normalizeHostname(input.hostname);
  const challenge = createDomainChallenge({ ...input, hostname });
  const verified = await verifyWellKnownChallenge({ hostname, expectedChallenge: challenge, adapter: input.adapter });
  if (!verified) {
    throw new AcquisitionFailure("DOMAIN_PROOF_REQUIRED", "Exact well-known domain proof was not observed.", "REFUSED");
  }
  return {
    method: "WELL_KNOWN_HMAC_V1",
    hostname,
    nonce: input.nonce,
    challenge,
    verificationUrl: domainVerificationUrl(hostname),
    verifiedAt: now.toISOString(),
    expiresAt: input.expiresAt,
  };
}

export function assertShareablePublicationAllowed(
  hostname: string,
  proof: DomainControlProof | undefined,
  publicationAt: string,
): asserts proof is DomainControlProof {
  const normalized = normalizeHostname(hostname);
  const publicationTime = parseTimestamp(publicationAt);
  if (hostname !== normalized) {
    throw new AcquisitionFailure("DOMAIN_PROOF_REQUIRED", "Subject hostname must already be normalized ASCII.", "REFUSED");
  }
  if (
    !proof ||
    proof.method !== "WELL_KNOWN_HMAC_V1" ||
    proof.hostname !== normalized ||
    proof.verificationUrl !== domainVerificationUrl(normalized) ||
    parseTimestamp(proof.verifiedAt) > publicationTime ||
    parseTimestamp(proof.expiresAt) < publicationTime ||
    parseTimestamp(proof.verifiedAt) >= parseTimestamp(proof.expiresAt) ||
    parseTimestamp(proof.expiresAt) - parseTimestamp(proof.verifiedAt) > MAX_CHALLENGE_LIFETIME_MS
  ) {
    throw new AcquisitionFailure(
      "DOMAIN_PROOF_REQUIRED",
      "A shareable counterparty artifact requires unexpired proof for the exact subject.",
      "REFUSED",
    );
  }
}
