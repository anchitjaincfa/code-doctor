export const DEFAULT_PASTED_SOURCE_URL = "https://pasted-response.invalid/";
export const MAX_PASTED_BODY_BYTES = 1_048_576;
export const MAX_PASTED_HEADER_BYTES = 64 * 1_024;
export const MAX_PASTED_HEADER_COUNT = 100;
export const MAX_PASTED_HEADER_VALUE_BYTES = 16_384;
export const MAX_RAW_RESPONSE_BYTES =
  MAX_PASTED_BODY_BYTES + MAX_PASTED_HEADER_BYTES + 4_096;

export interface ParsedHttpResponse {
  readonly url: string;
  readonly status: number;
  readonly headers: Readonly<Record<string, readonly string[]>>;
  readonly body: string;
}

export class HttpResponseParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HttpResponseParseError";
  }
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

function refuse(message: string): never {
  throw new HttpResponseParseError(message);
}

function normalizeSourceUrl(rawSourceUrl: string): string {
  const candidate = rawSourceUrl.trim() || DEFAULT_PASTED_SOURCE_URL;
  if (candidate.length > 2_048) refuse("Source URL exceeds 2,048 characters.");

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return refuse("Source URL must be an absolute HTTP(S) URL.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    refuse("Source URL must be HTTP(S) and contain no credentials.");
  }
  url.hash = "";
  return url.toString();
}

function responseParts(raw: string): { head: string; body: string } {
  const separator = /\r?\n\r?\n/.exec(raw);
  if (!separator || separator.index === undefined) return { head: raw, body: "" };
  return {
    head: raw.slice(0, separator.index),
    body: raw.slice(separator.index + separator[0].length),
  };
}

export function parseRawHttpResponse(
  rawResponse: string,
  rawSourceUrl = DEFAULT_PASTED_SOURCE_URL,
): ParsedHttpResponse {
  const raw = rawResponse.charCodeAt(0) === 0xfeff ? rawResponse.slice(1) : rawResponse;
  if (!raw.trim()) refuse("Paste an HTTP status line and response headers before analyzing.");
  if (byteLength(raw) > MAX_RAW_RESPONSE_BYTES) {
    refuse("Pasted response exceeds the client-side byte budget.");
  }

  const { head, body } = responseParts(raw);
  if (byteLength(head) > MAX_PASTED_HEADER_BYTES) {
    refuse("Response status and headers exceed the 64 KiB client-side budget.");
  }
  if (byteLength(body) > MAX_PASTED_BODY_BYTES) {
    refuse("Response body exceeds the 1 MiB client-side budget.");
  }

  const lines = head.split(/\r?\n/);
  const statusLine = lines.shift()?.trim() ?? "";
  const statusMatch = /^HTTP\/(?:\d+(?:\.\d+)?)\s+([1-5]\d{2})(?:\s+.*)?$/i.exec(statusLine);
  if (!statusMatch) {
    refuse("First line must be an HTTP status line such as HTTP/1.1 200 OK.");
  }
  const status = Number(statusMatch[1]);

  if (lines.length > MAX_PASTED_HEADER_COUNT) {
    refuse("Response contains more than 100 header lines.");
  }

  const mutable: Record<string, string[]> = Object.create(null);
  for (const line of lines) {
    if (!line) continue;
    if (/^[ \t]/.test(line)) {
      refuse("Folded response header lines are not accepted.");
    }
    const colon = line.indexOf(":");
    if (colon <= 0) refuse("Every response header line must contain a name followed by a colon.");

    const name = line.slice(0, colon).trim().toLowerCase();
    if (!/^[!#$%&'*+\-.^_`|~0-9a-z]+$/.test(name)) {
      refuse("Response contains an invalid header name.");
    }
    const value = line.slice(colon + 1).trim();
    if (/[\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) {
      refuse("Response contains an invalid header value.");
    }
    if (byteLength(value) > MAX_PASTED_HEADER_VALUE_BYTES) {
      refuse("A response header value exceeds the 16 KiB client-side budget.");
    }

    const values = mutable[name] ?? [];
    values.push(value);
    Object.defineProperty(mutable, name, {
      value: values,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }

  const headers: Record<string, readonly string[]> = Object.create(null);
  for (const name of Object.keys(mutable).sort()) {
    Object.defineProperty(headers, name, {
      value: Object.freeze([...mutable[name]]),
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }

  return Object.freeze({
    url: normalizeSourceUrl(rawSourceUrl),
    status,
    headers: Object.freeze(headers),
    body,
  });
}
