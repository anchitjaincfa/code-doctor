import { getCatalogCheck } from "../catalog";
import type { Claim, DomainObservation, Run, Suppression } from "./types";
import { isCompletedRun } from "./state-machine";

const classificationState = {
  CONFIRMED: "EXPOSED_CONFIRMED",
  INDICATED: "EXPOSED_INDICATED",
  EXPECTED_PUBLIC: "EXPECTED_PUBLIC",
} as const;

export function claimFromObservation(run: Run, observation: DomainObservation): Claim {
  getCatalogCheck(observation.checkId);

  if (observation.outcome === "CONDITION_OBSERVED") {
    if (observation.evidence.length === 0) throw new Error(`${observation.checkId} requires evidence`);
    return Object.freeze({
      checkId: observation.checkId,
      state: classificationState[observation.classification],
      evidence: observation.evidence,
      limitation: observation.limitation,
    });
  }

  if (observation.outcome === "CONDITION_NOT_OBSERVED") {
    if (observation.evidence.length === 0) throw new Error(`${observation.checkId} requires evidence`);
    if (!isCompletedRun(run)) {
      return Object.freeze({
        checkId: observation.checkId,
        state: "INCONCLUSIVE",
        evidence: observation.evidence,
        limitation: "The run did not complete, so absence was not claimed.",
      });
    }
    return Object.freeze({
      checkId: observation.checkId,
      state: "NOT_OBSERVED",
      evidence: observation.evidence,
      limitation: observation.limitation,
    });
  }

  if (observation.outcome === "NOT_APPLICABLE") {
    return Object.freeze({
      checkId: observation.checkId,
      state: "NOT_APPLICABLE",
      evidence: [observation.applicabilityEvidence.evidence],
      applicabilityEvidence: observation.applicabilityEvidence,
    });
  }

  if (observation.outcome === "UNVERIFIABLE_WITHOUT") {
    return Object.freeze({
      checkId: observation.checkId,
      state: "UNVERIFIABLE_WITHOUT",
      evidence: [],
      limitation: observation.limitation,
    });
  }

  return Object.freeze({
    checkId: observation.checkId,
    state: "INCONCLUSIVE",
    evidence: observation.evidence ?? [],
    limitation: observation.limitation,
  });
}

export function suppressClaim(claim: Claim, suppression: Suppression, now: string): Claim {
  if (!suppression.actor.trim() || !suppression.reason.trim()) throw new Error("Suppression requires an actor and reason");
  if (Date.parse(suppression.expiresAt) <= Date.parse(now)) throw new Error("Suppression expiry must be in the future");
  return Object.freeze({ ...claim, state: "SUPPRESSED", suppression });
}
