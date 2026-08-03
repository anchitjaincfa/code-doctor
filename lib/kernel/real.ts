import { CATALOG_VERSION } from "../catalog";
import type { Evidence, EvidenceRecipe, RealProvenance, Run } from "./types";

export function createRealRun(input: {
  id: string;
  subject: string;
  acquisition: RealProvenance["acquisition"];
  authorizationRecord: string;
  createdAt: string;
}): Run {
  if (input.subject.endsWith(".invalid")) throw new Error("Reserved .invalid subjects are illustrative only");
  if (!input.authorizationRecord.trim()) throw new Error("Real runs require an authorization record");
  return Object.freeze({
    id: input.id,
    subject: input.subject,
    catalogVersion: CATALOG_VERSION,
    state: "PLANNED",
    provenance: Object.freeze({
      kind: "REAL",
      acquisition: input.acquisition,
      authorizationRecord: input.authorizationRecord,
      authorizedSubject: input.subject,
    }),
    createdAt: input.createdAt,
    stateChangedAt: input.createdAt,
  });
}

export function createRealEvidence(input: {
  summary: string;
  fingerprint?: string;
  recipe: EvidenceRecipe;
  redaction: Evidence["redaction"];
  observedAt: string;
  expiresAt: string;
}): Evidence {
  return Object.freeze({ ...input, catalogVersion: CATALOG_VERSION, provenanceKind: "REAL" });
}
