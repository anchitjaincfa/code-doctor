import { createHash } from "node:crypto";
import type { ObservationClassification } from "../kernel";

export interface SecretSignal {
  readonly classification: ObservationClassification;
  readonly summary: string;
  readonly fingerprint: string;
}

export function fingerprintSecret(value: string): string {
  return `sha256:${createHash("sha256").update(value).digest("hex").slice(0, 16)}`;
}

function decodeJwtRole(value: string): string | undefined {
  const parts = value.split(".");
  if (parts.length !== 3) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: unknown };
    return typeof payload.role === "string" ? payload.role : undefined;
  } catch {
    return undefined;
  }
}

function supabaseSignals(html: string): SecretSignal[] {
  const signals: SecretSignal[] = [];
  const expression = /(?:SUPABASE_(?:ANON|SERVICE_ROLE)_KEY|supabase(?:Anon|ServiceRole)?Key)["']?\s*[:=]\s*["']([^"'<>\s]{16,})["']/gi;
  for (const match of html.matchAll(expression)) {
    const value = match[1];
    const role = decodeJwtRole(value);
    if (role === "anon") {
      signals.push({
        classification: "EXPECTED_PUBLIC",
        summary: "Supabase JWT role claim decoded as anon. Public use may be intentional; row-level authorization was not observable.",
        fingerprint: fingerprintSecret(value),
      });
    } else if (role === "service_role") {
      signals.push({
        classification: "CONFIRMED",
        summary: "Supabase JWT role claim decoded as service_role. The credential value was discarded.",
        fingerprint: fingerprintSecret(value),
      });
    } else {
      signals.push({
        classification: "INDICATED",
        summary: "A Supabase key-shaped value could not be decoded to a known role. Privilege remains unknown.",
        fingerprint: fingerprintSecret(value),
      });
    }
  }
  return signals;
}

const HIGH_CONFIDENCE_PATTERNS: readonly {
  readonly label: string;
  readonly expression: RegExp;
}[] = [
  { label: "AWS access-key identifier", expression: /AKIA[0-9A-Z]{16}/g },
  { label: "Stripe secret-key shape", expression: /sk_(?:live|test)_[A-Za-z0-9]{16,}/g },
  { label: "GitHub token shape", expression: /gh[pousr]_[A-Za-z0-9]{20,}/g },
  { label: "private-key block", expression: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
];

export function detectInlineSecretSignals(html: string): readonly SecretSignal[] {
  const signals = [...supabaseSignals(html)];
  for (const pattern of HIGH_CONFIDENCE_PATTERNS) {
    for (const match of html.matchAll(pattern.expression)) {
      const value = match[0];
      signals.push({
        classification: "CONFIRMED",
        summary: `A high-confidence ${pattern.label} was present. The matched value was discarded.`,
        fingerprint: fingerprintSecret(value),
      });
    }
  }
  return Object.freeze(signals);
}
