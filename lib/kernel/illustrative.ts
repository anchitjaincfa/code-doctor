import { CATALOG_VERSION } from "../catalog";
import type { Evidence, EvidenceRecipe, Run } from "./types";

export function createIllustrativeRun(input: {
  id: `tour:${string}`;
  subject: `${string}.invalid`;
  createdAt: string;
}): Run {
  if (!input.id.startsWith("tour:")) throw new Error("Illustrative run ids use the tour namespace");
  if (!input.subject.endsWith(".invalid")) throw new Error("Illustrative subjects use the reserved .invalid suffix");
  return Object.freeze({
    id: input.id,
    subject: input.subject,
    catalogVersion: CATALOG_VERSION,
    state: "PLANNED",
    provenance: Object.freeze({ kind: "ILLUSTRATIVE", namespace: "tour", watermark: "ILLUSTRATIVE" }),
    createdAt: input.createdAt,
    stateChangedAt: input.createdAt,
  });
}

export function createIllustrativeEvidence(input: {
  summary: string;
  recipe: EvidenceRecipe;
  observedAt: string;
  expiresAt: string;
}): Evidence {
  return Object.freeze({
    ...input,
    redaction: "METADATA_ONLY",
    catalogVersion: CATALOG_VERSION,
    provenanceKind: "ILLUSTRATIVE",
  });
}
