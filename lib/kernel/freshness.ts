import type { Evidence } from "./types";

export type Freshness = "CURRENT" | "STALE" | "NOT_YET_VALID" | "INVALID";

export function evidenceFreshness(evidence: Evidence, now: string): Freshness {
  const observed = Date.parse(evidence.observedAt);
  const expires = Date.parse(evidence.expiresAt);
  const current = Date.parse(now);
  if ([observed, expires, current].some(Number.isNaN) || expires <= observed) return "INVALID";
  if (current < observed) return "NOT_YET_VALID";
  if (current >= expires) return "STALE";
  return "CURRENT";
}

export function allEvidenceCurrent(evidence: readonly Evidence[], now: string): boolean {
  return evidence.length > 0 && evidence.every((item) => evidenceFreshness(item, now) === "CURRENT");
}
