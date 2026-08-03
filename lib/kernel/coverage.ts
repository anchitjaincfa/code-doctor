import {
  CATALOG_V1,
  CONSEQUENCE_ORDER,
  consequenceRank,
  type CatalogCheck,
  type CatalogCheckId,
  type Consequence,
} from "../catalog";
import type { Claim, ClaimState, Provenance } from "./types";

type CoverageBucket = "OBSERVED" | "UNKNOWN" | "EXCLUDED";

function coverageBucket(state: ClaimState | undefined): CoverageBucket {
  if (state === undefined) return "UNKNOWN";
  switch (state) {
    case "EXPOSED_CONFIRMED":
    case "EXPOSED_INDICATED":
    case "EXPECTED_PUBLIC":
    case "NOT_OBSERVED":
      return "OBSERVED";
    case "NOT_APPLICABLE":
      return "EXCLUDED";
    case "INCONCLUSIVE":
    case "UNVERIFIABLE_WITHOUT":
    case "SUPPRESSED":
      return "UNKNOWN";
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

export interface Coverage {
  readonly catalogSize: number;
  readonly excludedWithEvidence: number;
  readonly denominator: number;
  readonly observed: number;
  readonly unknown: number;
  readonly provenanceKind?: Provenance["kind"];
  readonly unknownByConsequence: Readonly<Record<Consequence, readonly CatalogCheckId[]>>;
}

export function computeCoverage(
  claims: readonly Claim[],
  catalog: readonly CatalogCheck[] = CATALOG_V1,
): Coverage {
  const catalogIds = new Set(catalog.map((entry) => entry.id));
  const byId = new Map<CatalogCheckId, Claim>();
  const provenanceKind = claims[0]?.provenanceKind;

  for (const claim of claims) {
    if (!catalogIds.has(claim.checkId)) throw new Error(`Claim is outside the pinned catalog: ${claim.checkId}`);
    if (byId.has(claim.checkId)) throw new Error(`Duplicate claim: ${claim.checkId}`);
    if (claim.provenanceKind !== provenanceKind) throw new Error("Real and illustrative claims cannot share coverage");
    if (claim.evidence.some((item) => item.provenanceKind !== claim.provenanceKind)) {
      throw new Error(`Claim evidence provenance mismatch: ${claim.checkId}`);
    }
    if (
      claim.state === "NOT_APPLICABLE" &&
      (!claim.applicabilityEvidence ||
        claim.applicabilityEvidence.evidence.provenanceKind !== claim.provenanceKind)
    ) {
      throw new Error(`NOT_APPLICABLE needs evidence with matching provenance: ${claim.checkId}`);
    }
    byId.set(claim.checkId, claim);
  }

  const excluded = catalog.filter((entry) => coverageBucket(byId.get(entry.id)?.state) === "EXCLUDED");
  const denominator = catalog.length - excluded.length;
  const observed = catalog.filter((entry) => coverageBucket(byId.get(entry.id)?.state) === "OBSERVED").length;

  const unknownEntries = catalog
    .filter((entry) => coverageBucket(byId.get(entry.id)?.state) === "UNKNOWN")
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
    provenanceKind,
    unknownByConsequence: Object.freeze(unknownByConsequence),
  });
}
