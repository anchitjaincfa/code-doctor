import { describe, expect, it } from "vitest";
import { getCatalogCheck } from "../catalog";
import {
  claimFromObservation,
  computeCoverage,
  containsForbiddenResultClaim,
  createIllustrativeEvidence,
  createIllustrativeRun,
  createRealEvidence,
  createRealRun,
  deriveResultHeadline,
  evidenceFreshness,
  transitionRun,
  type Claim,
  type Evidence,
  type Run,
} from "./index";

const at = "2026-08-03T03:00:00.000Z";
const expires = "2026-08-10T03:00:00.000Z";

function planned(): Run {
  return createRealRun({
    id: "run:1",
    subject: "example.com",
    acquisition: "USER_SUPPLIED",
    authorizationRecord: "user-paste:1",
    createdAt: at,
  });
}

function executing(): Run {
  let run = planned();
  run = transitionRun(run, "AUTHORIZED", at);
  run = transitionRun(run, "BUDGETED", at);
  return transitionRun(run, "EXECUTING", at);
}

function completed(): Run {
  return transitionRun(executing(), "COMPLETED", at);
}

function evidence(summary = "Named condition was checked."): Evidence {
  return createRealEvidence({
    summary,
    recipe: {
      source: "RESPONSE_HEADER",
      selector: "x-test",
      transformation: "Presence check",
    },
    redaction: "METADATA_ONLY",
    observedAt: at,
    expiresAt: expires,
  });
}

describe("trust kernel", () => {
  it("allows only the declared run-state graph", () => {
    const run = planned();
    expect(() => transitionRun(run, "EXECUTING", at)).toThrow(/Illegal run transition/);
    expect(completed().state).toBe("COMPLETED");
    expect(() => transitionRun(completed(), "EXECUTING", at)).toThrow(/Illegal run transition/);
  });

  it("never converts an incomplete negative observation to NOT_OBSERVED", () => {
    const claim = claimFromObservation(executing(), {
      checkId: "HSTS",
      outcome: "CONDITION_NOT_OBSERVED",
      evidence: [evidence()],
    });
    expect(claim.state).toBe("INCONCLUSIVE");
    expect(claim.limitation).toMatch(/did not complete/);
  });

  it("pins the denominator to the catalog and excludes only evidence-bearing NOT_APPLICABLE", () => {
    const tls = claimFromObservation(completed(), {
      checkId: "TLS_TRANSPORT",
      outcome: "CONDITION_NOT_OBSERVED",
      evidence: [evidence()],
    });
    const hsts = claimFromObservation(completed(), {
      checkId: "HSTS",
      outcome: "NOT_APPLICABLE",
      applicabilityEvidence: { reason: "HTTP response", evidence: evidence("The final URL was HTTP.") },
    });
    const coverage = computeCoverage([tls, hsts], [getCatalogCheck("TLS_TRANSPORT"), getCatalogCheck("HSTS")]);
    expect(coverage).toMatchObject({
      catalogSize: 2,
      excludedWithEvidence: 1,
      denominator: 1,
      observed: 1,
      unknown: 0,
    });

    const invalid = { checkId: "HSTS", state: "NOT_APPLICABLE", evidence: [] } as unknown as Claim;
    expect(() => computeCoverage([invalid], [getCatalogCheck("HSTS")])).toThrow(/needs evidence/);
  });

  it("keeps real and illustrative identities disjoint", () => {
    const real = planned();
    const tour = createIllustrativeRun({
      id: "tour:handoff",
      subject: "handoff.invalid",
      createdAt: at,
    });
    expect(real.provenance.kind).toBe("REAL");
    expect(tour.provenance).toMatchObject({ kind: "ILLUSTRATIVE", watermark: "ILLUSTRATIVE" });
    expect(() =>
      createRealRun({
        id: "run:bad",
        subject: "tour.invalid",
        acquisition: "USER_SUPPLIED",
        authorizationRecord: "paste:2",
        createdAt: at,
      }),
    ).toThrow(/illustrative only/);

    let tourExecuting = transitionRun(tour, "AUTHORIZED", at);
    tourExecuting = transitionRun(tourExecuting, "BUDGETED", at);
    tourExecuting = transitionRun(tourExecuting, "EXECUTING", at);
    expect(() =>
      claimFromObservation(tourExecuting, {
        checkId: "HSTS",
        outcome: "CONDITION_OBSERVED",
        classification: "INDICATED",
        evidence: [evidence()],
      }),
    ).toThrow(/provenance/);

    const tourEvidence = createIllustrativeEvidence({
      summary: "Illustrative condition.",
      recipe: { source: "RUN_RECORD", selector: "tour", transformation: "Fixed fixture" },
      observedAt: at,
      expiresAt: expires,
    });
    const tourClaim = claimFromObservation(tourExecuting, {
      checkId: "HSTS",
      outcome: "CONDITION_OBSERVED",
      classification: "INDICATED",
      evidence: [tourEvidence],
    });
    const realClaim = claimFromObservation(executing(), {
      checkId: "TLS_TRANSPORT",
      outcome: "CONDITION_OBSERVED",
      classification: "INDICATED",
      evidence: [evidence()],
    });
    expect(() =>
      computeCoverage(
        [realClaim, tourClaim],
        [getCatalogCheck("TLS_TRANSPORT"), getCatalogCheck("HSTS")],
      ),
    ).toThrow(/cannot share coverage/);
    expect(() =>
      claimFromObservation(planned(), {
        checkId: "HSTS",
        outcome: "INCONCLUSIVE",
        limitation: "No acquisition began.",
      }),
    ).toThrow(/cannot produce claims/);
  });

  it("treats freshness as orthogonal and never renders a null headline for incomplete work", () => {
    expect(evidenceFreshness(evidence(), "2026-08-04T03:00:00.000Z")).toBe("CURRENT");
    expect(evidenceFreshness(evidence(), expires)).toBe("STALE");

    const incompleteHeadline = deriveResultHeadline(executing(), []);
    expect(incompleteHeadline).not.toMatch(/nothing exposed/i);
    expect(incompleteHeadline).toMatch(/did not complete/i);

    const nullHeadline = deriveResultHeadline(completed(), []);
    expect(nullHeadline).toMatch(/one thing/i);
    expect(nullHeadline).toMatch(/invisible from outside/i);
    expect(containsForbiddenResultClaim(nullHeadline)).toBe(false);
  });
});
