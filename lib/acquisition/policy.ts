import { isIP } from "node:net";
import { domainToASCII } from "node:url";
import { AcquisitionFailure } from "./types";

export interface NormalizedTarget {
  readonly url: URL;
  readonly hostname: string;
  readonly port: 80 | 443;
}

export interface CommittedTarget {
  readonly hostname: string;
  readonly protocols: readonly ("http:" | "https:")[];
  readonly ports: readonly (80 | 443)[];
}

// Exact hosts only. Adding a host is a reviewed code change; runtime input cannot expand this list.
export const COMMITTED_LIVE_TARGETS: readonly CommittedTarget[] = Object.freeze([
  Object.freeze({
    hostname: "code-doctor-range.vercel.app",
    protocols: Object.freeze(["https:"] as const),
    ports: Object.freeze([443] as const),
  }),
]);

const SPECIAL_SUFFIXES = [
  "localhost",
  "local",
  "internal",
  "intranet",
  "home",
  "lan",
  "test",
  "invalid",
  "example",
  "onion",
  "arpa",
] as const;

function refuse(code: ConstructorParameters<typeof AcquisitionFailure>[0], message: string): never {
  throw new AcquisitionFailure(code, message, "REFUSED");
}

export function normalizeTarget(raw: string): NormalizedTarget {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2_048) {
    refuse("INVALID_INPUT", "Target must be a non-empty URL no longer than 2048 characters.");
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    refuse("INVALID_INPUT", "Target is not a valid absolute URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    refuse("UNSUPPORTED_SCHEME", "Only HTTP and HTTPS targets are supported.");
  }
  if (url.username || url.password) {
    refuse("USERINFO_NOT_ALLOWED", "Credentials in target URLs are not allowed.");
  }
  if (/%(?![0-9a-f]{2})/i.test(`${url.pathname}${url.search}`)) {
    refuse("INVALID_INPUT", "Target contains malformed percent encoding.");
  }

  const ascii = domainToASCII(url.hostname.replace(/\.$/, "")).toLowerCase();
  if (!ascii || ascii.length > 253 || ascii.split(".").some((label) => !label || label.length > 63)) {
    refuse("INVALID_INPUT", "Target hostname is invalid.");
  }
  if (isIP(ascii) !== 0 || /^\[.*\]$/.test(url.hostname)) {
    refuse("IP_LITERAL_NOT_ALLOWED", "IP-literal targets are not allowed.");
  }
  if (ascii.split(".").length < 2 || SPECIAL_SUFFIXES.some((suffix) => ascii === suffix || ascii.endsWith(`.${suffix}`))) {
    refuse("SPECIAL_USE_HOST_NOT_ALLOWED", "Special-use and single-label hostnames are not allowed.");
  }

  const inferredPort = url.protocol === "https:" ? 443 : 80;
  const explicitPort = url.port ? Number(url.port) : inferredPort;
  if (explicitPort !== 80 && explicitPort !== 443) {
    refuse("PORT_NOT_ALLOWED", "Only ports 80 and 443 are allowed.");
  }

  url.hostname = ascii;
  url.hash = "";
  return { url, hostname: ascii, port: explicitPort };
}

export function authorizeCommittedTarget(
  target: NormalizedTarget,
  allowlist: readonly CommittedTarget[] = COMMITTED_LIVE_TARGETS,
): CommittedTarget {
  const rule = allowlist.find(
    (candidate) =>
      candidate.hostname === target.hostname &&
      candidate.protocols.includes(target.url.protocol as "http:" | "https:") &&
      candidate.ports.includes(target.port),
  );
  if (!rule) {
    refuse("TARGET_NOT_AUTHORIZED", "Live capture is limited to the committed consented-target allowlist.");
  }
  return rule;
}

function parseV4(address: string): number[] | null {
  if (isIP(address) !== 4) return null;
  const parts = address.split(".").map(Number);
  return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)
    ? parts
    : null;
}

function expandV6(address: string): number[] | null {
  if (isIP(address) !== 6) return null;
  const zoneFree = address.toLowerCase().split("%")[0];
  const [leftRaw, rightRaw] = zoneFree.split("::");
  if (zoneFree.split("::").length > 2) return null;

  const parseSide = (side: string | undefined): number[] => {
    if (!side) return [];
    const output: number[] = [];
    for (const part of side.split(":")) {
      if (part.includes(".")) {
        const v4 = parseV4(part);
        if (!v4) return [];
        output.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
      } else {
        output.push(Number.parseInt(part, 16));
      }
    }
    return output;
  };

  const left = parseSide(leftRaw);
  const right = parseSide(rightRaw);
  if (zoneFree.includes("::")) {
    const zeros = 8 - left.length - right.length;
    if (zeros < 1) return null;
    return [...left, ...Array.from({ length: zeros }, () => 0), ...right];
  }
  return left.length === 8 ? left : null;
}

export function isPublicAddress(address: string): boolean {
  const v4 = parseV4(address);
  if (v4) {
    const [a, b, c] = v4;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 192 && b === 0 && c === 0) return false;
    if (a === 192 && b === 0 && c === 2) return false;
    if (a === 192 && b === 88 && c === 99) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    if (a === 198 && b === 51 && c === 100) return false;
    if (a === 203 && b === 0 && c === 113) return false;
    return true;
  }

  const v6 = expandV6(address);
  if (!v6) return false;
  const [first, second] = v6;
  // Launch transport intentionally accepts only global-unicast 2000::/3.
  if (first < 0x2000 || first > 0x3fff) return false;
  if (first === 0x2002) return false; // 6to4 can tunnel special-use IPv4.
  if (first === 0x2001 && second <= 0x01ff) return false; // Teredo, ORCHID, and protocol assignments.
  if (first === 0x2001 && second === 0x0db8) return false;
  if (first === 0x3fff && second <= 0x0fff) return false; // RFC 9637 documentation prefix 3fff::/20.
  return true;
}

export interface ResolvedAddress {
  readonly address: string;
  readonly family: 4 | 6;
}

export function selectPinnedAddress(addresses: readonly ResolvedAddress[]): ResolvedAddress {
  if (addresses.length === 0) {
    throw new AcquisitionFailure("DNS_FAILED", "Target did not resolve to an address.", "INCONCLUSIVE");
  }
  if (
    addresses.some((entry) => {
      const actualFamily = isIP(entry.address);
      return (
        (actualFamily !== 4 && actualFamily !== 6) ||
        actualFamily !== entry.family ||
        !isPublicAddress(entry.address)
      );
    })
  ) {
    throw new AcquisitionFailure(
      "ADDRESS_NOT_PUBLIC",
      "Target resolution included an invalid, family-mismatched, non-public, or special-use address.",
      "REFUSED",
    );
  }
  return [...addresses].sort((a, b) => a.family - b.family || a.address.localeCompare(b.address))[0];
}
