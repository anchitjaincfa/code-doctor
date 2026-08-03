import { getCatalogCheck } from "../catalog";
import type { Claim, DomainObservation, Evidence, Run, Suppression } from "./types";
import { isCompletedRun } from "./state-machine";

const classificationState = {
  CONFIRMED: "EXPOSED_CONFIRMED",
  INDICATED: "EXPOSED_INDICATED",
  EXPECTED_PUBLIC: "EXPECTED_PUBLIC",
} as const;

function validateEvidence(run: Run, checkId: string, evidence: readonly Evidence[]): void {
  if (evidence.length === 0) throw new Error(`${checkId} requires evidence`);
  for (const item of evidence) {
    if (item.provenanceKind !== run.provenance.kind) {
      throw new Error(`${checkId} evidence provenance does not match the run`);
    }
    if (item.catalogVersion !== run.catalogVersion) {
      throw new Error(`${checkId} evidence catalog version does not match the run`);
    }
    const observed = Date.parse(item.observedAt);
    const expires = Date.parse(item.expiresAt);
    if (Number.isNaN(observed) || Number.isNaN(expires) || expires <= observed) {
      throw new Error(`${checkId} evidence has an invalid observation window`);
    }
  }
}

export function claimFromObservation(run: Run, observation: DomainObservation): Claim {
  getCatalogCheck(observation.checkId);
  if (!["EXECUTING", "COMPLETED", "INCONCLUSIVE", "FAILED"].includes(run.state)) {
    throw new Error(`Run state ${run.state} cannot produce claims`);
  }
  const provenanceKind = run.provenance.kind;

  if (observation.outcome === "CONDITION_OBSERVED") {
    validateEvidence(run, observation.checkId, observation.evidence);
    return Object.freeze({
      checkId: observation.checkId,
      state: classificationState[observation.classification],
      provenanceKind,
      evidence: observation.evidence,
      limitation: observation.limitation,
    });
  }

  if (observation.outcome === "CONDITION_NOT_OBSERVED") {
    validateEvidence(run, observation.checkId, observation.evidence);
    if (!isCompletedRun(run)) {
      return Object.freeze({
        checkId: observation.checkId,
        state: "INCONCLUSIVE",
        provenanceKind,
        evidence: observation.evidence,
        limitation: "The run did not complete, so absence was not claimed.",
      });
    }
    return Object.freeze({
      checkId: observation.checkId,
      state: "NOT_OBSERVED",
      provenanceKind,
      evidence: observation.evidence,
      limitation: observation.limitation,
    });
  }

  if (observation.outcome === "NOT_APPLICABLE") {
    validateEvidence(run, observation.checkId, [observation.applicabilityEvidence.evidence]);
    return Object.freeze({
      checkId: observation.checkId,
      state: "NOT_APPLICABLE",
      provenanceKind,
      evidence: [observation.applicabilityEvidence.evidence],
      applicabilityEvidence: observation.applicabilityEvidence,
    });
  }

  if (observation.outcome === "UNVERIFIABLE_WITHOUT") {
    return Object.freeze({
      checkId: observation.checkId,
      state: "UNVERIFIABLE_WITHOUT",
      provenanceKind,
      evidence: [],
      limitation: observation.limitation,
    });
  }

  if (observation.evidence?.length) validateEvidence(run, observation.checkId, observation.evidence);
  return Object.freeze({
    checkId: observation.checkId,
    state: "INCONCLUSIVE",
    provenanceKind,
    evidence: observation.evidence ?? [],
    limitation: observation.limitation,
  });
}

export function suppressClaim(claim: Claim, suppression: Suppression, now: string): Claim {
  if (!suppression.actor.trim() || !suppression.reason.trim()) throw new Error("Suppression requires an actor and reason");
  if (Date.parse(suppression.expiresAt) <= Date.parse(now)) throw new Error("Suppression expiry must be in the future");
  return Object.freeze({ ...claim, state: "SUPPRESSED", suppression });
}
