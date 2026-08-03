import {
  CATALOG_V1,
  CONSEQUENCE_ORDER,
  consequenceRank,
  type CatalogCheck,
  type CatalogCheckId,
  type Consequence,
} from "../catalog";
import type { Claim } from "./types";

const observedStates = new Set(["EXPOSED_CONFIRMED", "EXPOSED_INDICATED", "EXPECTED_PUBLIC", "NOT_OBSERVED"]);

export interface Coverage {
  readonly catalogSize: number;
  readonly excludedWithEvidence: number;
  readonly denominator: number;
  readonly observed: number;
  readonly unknown: number;
  readonly unknownByConsequence: Readonly<Record<Consequence, readonly CatalogCheckId[]>>;
}

export function computeCoverage(
  claims: readonly Claim[],
  catalog: readonly CatalogCheck[] = CATALOG_V1,
): Coverage {
  const catalogIds = new Set(catalog.map((entry) => entry.id));
  const byId = new Map<CatalogCheckId, Claim>();

  for (const claim of claims) {
    if (!catalogIds.has(claim.checkId)) throw new Error(`Claim is outside the pinned catalog: ${claim.checkId}`);
    if (byId.has(claim.checkId)) throw new Error(`Duplicate claim: ${claim.checkId}`);
    if (claim.state === "NOT_APPLICABLE" && !claim.applicabilityEvidence) {
      throw new Error(`NOT_APPLICABLE needs evidence: ${claim.checkId}`);
    }
    byId.set(claim.checkId, claim);
  }

  const excluded = catalog.filter((entry) => byId.get(entry.id)?.state === "NOT_APPLICABLE");
  const denominator = catalog.length - excluded.length;
  const observed = catalog.filter((entry) => {
    const state = byId.get(entry.id)?.state;
    return state ? observedStates.has(state) : false;
  }).length;

  const unknownEntries = catalog
    .filter((entry) => byId.get(entry.id)?.state !== "NOT_APPLICABLE")
    .filter((entry) => {
      const state = byId.get(entry.id)?.state;
      return !state || !observedStates.has(state);
    })
    .sort((a, b) => consequenceRank(a.consequence) - consequenceRank(b.consequence));

  const unknownByConsequence = Object.fromEntries(
    CONSEQUENCE_ORDER.map((level) => [
      level,
      Object.freeze(unknownEntries.filter((entry) => entry.consequence === level).map((entry) => entry.id)),
    ]),
  ) as Record<Consequence, readonly CatalogCheckId[]>;

  if (observed + unknownEntries.length !== denominator) throw new Error("Coverage invariant failed");

  return Object.freeze({
    catalogSize: catalog.length,
    excludedWithEvidence: excluded.length,
    denominator,
    observed,
    unknown: unknownEntries.length,
    unknownByConsequence: Object.freeze(unknownByConsequence),
  });
}
