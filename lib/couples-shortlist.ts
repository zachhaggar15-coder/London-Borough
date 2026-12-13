import type { CouplesRecommendation } from "@/lib/couples";
import { RENT_BASIS_OPTIONS } from "@/lib/rent";
import type { RentBasis } from "@/lib/types";

const SHORTLIST_SIZE = 3;
export const COUPLES_SHORTLIST_PATH = "/couples/shortlist";

type Candidate = Pick<
  CouplesRecommendation,
  "neighbourhood" | "commuteA" | "commuteB" | "selectedRentGbp" | "isExcluded"
>;

export function shortlistWithinLimits(
  ranked: Candidate[],
  maxA: number,
  maxB: number,
  budget: number | null,
): string[] {
  if (budget == null || !Number.isFinite(budget) || budget <= 0) return [];
  return ranked
    .filter(
      (item) =>
        !item.isExcluded &&
        item.commuteA != null &&
        item.commuteB != null &&
        item.commuteA <= maxA &&
        item.commuteB <= maxB &&
        item.selectedRentGbp > 0 &&
        item.selectedRentGbp <= budget,
    )
    .slice(0, SHORTLIST_SIZE)
    .map((item) => item.neighbourhood.id);
}

// Only public area slugs and a public rent category belong in the link.
// Never accept a full finder state, commute, budget, or place name here.
export function couplesShortlistPath(areaIds: string[], rentBasis: RentBasis) {
  const params = new URLSearchParams({
    areas: areaIds.slice(0, SHORTLIST_SIZE).join(","),
    rent: rentBasis,
  });
  return `${COUPLES_SHORTLIST_PATH}?${params}`;
}

export function readCouplesShortlist(
  areas: string | string[] | undefined,
  rent: string | string[] | undefined,
  knownAreas: ReadonlySet<string>,
  maxAreas = SHORTLIST_SIZE,
): { areaIds: string[]; rentBasis: RentBasis } | null {
  if (typeof areas !== "string" || areas.length > 420) return null;
  const rentBasis = RENT_BASIS_OPTIONS.find((item) => item === rent);
  if (!rentBasis) return null;

  const areaIds = areas.split(",");
  if (
    areaIds.length > maxAreas ||
    new Set(areaIds).size !== areaIds.length ||
    areaIds.some((id) => !knownAreas.has(id))
  ) {
    return null;
  }
  return { areaIds, rentBasis };
}

// Ranked "compromises" can exceed a soft limit. These tags and the explicit
// next action are based on the strict limits the user entered instead.
export function couplesLimitReasons(item: Candidate, maxA: number, maxB: number, budget: number | null): string[] {
  const reasons: string[] = [];
  if (item.commuteA == null || item.commuteB == null) reasons.push("A commute estimate is missing");
  if (item.commuteA != null && item.commuteA > maxA) reasons.push(`Person A is ${item.commuteA - maxA} min over`);
  if (item.commuteB != null && item.commuteB > maxB) reasons.push(`Person B is ${item.commuteB - maxB} min over`);
  if (budget != null && item.selectedRentGbp > budget) reasons.push("Estimated rent is over budget");
  return reasons;
}

export function suggestOneCouplesRelaxation(ranked: Candidate[], maxA: number, maxB: number, budget: number | null) {
  const initial = shortlistWithinLimits(ranked, maxA, maxB, budget).length;
  const trials: { field: "a" | "b" | "budget"; value: number; extra: number }[] = [
    ...(maxA < 90 ? [{ field: "a" as const, value: maxA + 5, extra: shortlistWithinLimits(ranked, maxA + 5, maxB, budget).length - initial }] : []),
    ...(maxB < 90 ? [{ field: "b" as const, value: maxB + 5, extra: shortlistWithinLimits(ranked, maxA, maxB + 5, budget).length - initial }] : []),
    ...(budget != null && budget > 0 ? [{ field: "budget" as const, value: budget + 100, extra: shortlistWithinLimits(ranked, maxA, maxB, budget + 100).length - initial }] : []),
  ];
  return trials.sort((a, b) => b.extra - a.extra).find((trial) => trial.extra > 0) ?? null;
}
