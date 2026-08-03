import { Buffer } from "node:buffer";
import { AcquisitionFailure, type CapturedResponse } from "./types";

export const MAX_PASTED_BODY_BYTES = 1_048_576;
export const MAX_HEADER_COUNT = 100;
export const MAX_HEADER_VALUE_BYTES = 16_384;

export type HeaderInput = Readonly<Record<string, string | readonly string[]>>;

export function normalizeHeaders(input: HeaderInput): Readonly<Record<string, readonly string[]>> {
  const entries = Object.entries(input);
  if (entries.length > MAX_HEADER_COUNT) {
    throw new AcquisitionFailure("INVALID_INPUT", "Too many response headers.", "REFUSED");
  }

  const normalized = new Map<string, string[]>();
  for (const [rawName, rawValues] of entries) {
    const name = rawName.trim().toLowerCase();
    if (!/^[!#$%&'*+\-.^_`|~0-9a-z]+$/.test(name)) {
      throw new AcquisitionFailure("INVALID_INPUT", "Response contains an invalid header name.", "REFUSED");
    }
    const values = Array.isArray(rawValues) ? rawValues : [rawValues];
    if (values.length === 0) continue;
    for (const rawValue of values) {
      if (typeof rawValue !== "string" || /[\r\n]/.test(rawValue)) {
        throw new AcquisitionFailure("INVALID_INPUT", "Response contains an invalid header value.", "REFUSED");
      }
      const value = rawValue.trim();
      if (Buffer.byteLength(value, "utf8") > MAX_HEADER_VALUE_BYTES) {
        throw new AcquisitionFailure("INVALID_INPUT", "Response header value exceeds its byte budget.", "REFUSED");
      }
      const bucket = normalized.get(name) ?? [];
      bucket.push(value);
      normalized.set(name, bucket);
    }
  }

  const output: Record<string, readonly string[]> = Object.create(null);
  for (const [name, values] of [...normalized.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    Object.defineProperty(output, name, {
      value: Object.freeze([...values]),
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }
  return Object.freeze(output);
}

export interface PastedResponseInput {
  readonly url: string;
  readonly status: number;
  readonly headers: HeaderInput;
  readonly body: string;
}

export function capturePastedResponse(input: PastedResponseInput, now = new Date()): CapturedResponse {
  let url: URL;
  try {
    url = new URL(input.url);
  } catch {
    throw new AcquisitionFailure("INVALID_INPUT", "Response URL must be absolute.", "REFUSED");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new AcquisitionFailure("INVALID_INPUT", "Response URL must be HTTP(S) and contain no credentials.", "REFUSED");
  }
  if (!Number.isInteger(input.status) || input.status < 100 || input.status > 599) {
    throw new AcquisitionFailure("INVALID_INPUT", "Response status must be an integer from 100 through 599.", "REFUSED");
  }
  if (typeof input.body !== "string") {
    throw new AcquisitionFailure("INVALID_INPUT", "Response body must be text.", "REFUSED");
  }
  const bytesRead = Buffer.byteLength(input.body, "utf8");
  if (bytesRead > MAX_PASTED_BODY_BYTES) {
    throw new AcquisitionFailure("BYTE_LIMIT_EXCEEDED", "Pasted response exceeds the byte budget.", "REFUSED");
  }

  url.hash = "";
  return {
    provenance: "pasted-response",
    requestedUrl: url.toString(),
    finalUrl: url.toString(),
    status: input.status,
    headers: normalizeHeaders(input.headers),
    body: input.body,
    observedAt: now.toISOString(),
    redirects: [],
    bytesRead,
  };
}
