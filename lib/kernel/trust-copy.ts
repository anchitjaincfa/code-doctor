import type { Claim, Run } from "./types";

export const TRUST_COPY = Object.freeze({
  incompleteHeadline: "The observation did not complete. No absence claim was produced.",
  unknownLead: "High-consequence areas outside this observation remain unknown.",
  expectedPublicCaveat: "Public use may be intentional. The control that limits what this value can do was not observed.",
  sourceMapLimit: "A source-map reference was present. The map was not requested, so accessibility is unknown.",
  noCertification: "This bounded observation is not a certification or penetration test.",
});

export const FORBIDDEN_RESULT_CLAIMS = Object.freeze(["secure", "safe", "protected", "all clear", "passed"]);

export function deriveResultHeadline(run: Run, claims: readonly Claim[]): string {
  if (run.state !== "COMPLETED") return TRUST_COPY.incompleteHeadline;
  const exposed = claims.filter((claim) =>
    claim.state === "EXPOSED_CONFIRMED" || claim.state === "EXPOSED_INDICATED",
  );
  if (exposed.length > 0) {
    return `The bounded response observation recorded ${exposed.length} condition${exposed.length === 1 ? "" : "s"} for review.`;
  }
  return `We looked at one thing: the public response from ${run.subject}. In that response we found nothing exposed. Most ways an app leaks customer data are invisible from outside, and we did not look at them.`;
}

export function containsForbiddenResultClaim(value: string): boolean {
  return FORBIDDEN_RESULT_CLAIMS.some((term) =>
    new RegExp(`\\b${term.replace(" ", "\\s+")}\\b`, "i").test(value),
  );
}
