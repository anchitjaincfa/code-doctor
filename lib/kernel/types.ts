import type { CatalogCheckId } from "../catalog";

export const RUN_STATES = ["PLANNED", "AUTHORIZED", "BUDGETED", "EXECUTING", "COMPLETED", "INCONCLUSIVE", "REFUSED", "FAILED"] as const;
export type RunState = (typeof RUN_STATES)[number];

export const CLAIM_STATES = ["EXPOSED_CONFIRMED", "EXPOSED_INDICATED", "EXPECTED_PUBLIC", "NOT_OBSERVED", "INCONCLUSIVE", "UNVERIFIABLE_WITHOUT", "NOT_APPLICABLE", "SUPPRESSED"] as const;
export type ClaimState = (typeof CLAIM_STATES)[number];

export interface RealProvenance {
  readonly kind: "REAL";
  readonly acquisition: "USER_SUPPLIED" | "AUTHORIZED_RANGE" | "PROVED_DOMAIN";
  readonly authorizationRecord: string;
  readonly authorizedSubject: string;
}

export interface IllustrativeProvenance {
  readonly kind: "ILLUSTRATIVE";
  readonly namespace: "tour";
  readonly watermark: "ILLUSTRATIVE";
}

export type Provenance = RealProvenance | IllustrativeProvenance;

export interface Run {
  readonly id: string;
  readonly subject: string;
  readonly catalogVersion: "1.0";
  readonly state: RunState;
  readonly provenance: Provenance;
  readonly createdAt: string;
  readonly stateChangedAt: string;
}

export interface EvidenceRecipe {
  readonly source: "RESPONSE_HEADER" | "RESPONSE_URL" | "RESPONSE_BODY" | "RUN_RECORD";
  readonly selector: string;
  readonly transformation: string;
}

export interface Evidence {
  readonly summary: string;
  readonly fingerprint?: string;
  readonly recipe: EvidenceRecipe;
  readonly redaction: "NONE" | "MASKED" | "METADATA_ONLY";
  readonly observedAt: string;
  readonly expiresAt: string;
  readonly catalogVersion: "1.0";
  readonly provenanceKind: Provenance["kind"];
}

export interface ApplicabilityEvidence {
  readonly reason: string;
  readonly evidence: Evidence;
}

export type ObservationClassification = "CONFIRMED" | "INDICATED" | "EXPECTED_PUBLIC";

export type DomainObservation =
  | { readonly checkId: CatalogCheckId; readonly outcome: "CONDITION_OBSERVED"; readonly classification: ObservationClassification; readonly evidence: readonly Evidence[]; readonly limitation?: string }
  | { readonly checkId: CatalogCheckId; readonly outcome: "CONDITION_NOT_OBSERVED"; readonly evidence: readonly Evidence[]; readonly limitation?: string }
  | { readonly checkId: CatalogCheckId; readonly outcome: "INCONCLUSIVE"; readonly limitation: string; readonly evidence?: readonly Evidence[] }
  | { readonly checkId: CatalogCheckId; readonly outcome: "UNVERIFIABLE_WITHOUT"; readonly limitation: string }
  | { readonly checkId: CatalogCheckId; readonly outcome: "NOT_APPLICABLE"; readonly applicabilityEvidence: ApplicabilityEvidence };

export interface Suppression {
  readonly actor: string;
  readonly reason: string;
  readonly expiresAt: string;
}

export interface Claim {
  readonly checkId: CatalogCheckId;
  readonly state: ClaimState;
  readonly provenanceKind: Provenance["kind"];
  readonly evidence: readonly Evidence[];
  readonly limitation?: string;
  readonly applicabilityEvidence?: ApplicabilityEvidence;
  readonly suppression?: Suppression;
}
