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
): { areaIds: string[]; rentBasis: RentBasis } | null {
  if (typeof areas !== "string" || areas.length > 210) return null;
  const rentBasis = RENT_BASIS_OPTIONS.find((item) => item === rent);
  if (!rentBasis) return null;

  const areaIds = areas.split(",");
  if (
    areaIds.length > SHORTLIST_SIZE ||
    new Set(areaIds).size !== areaIds.length ||
    areaIds.some((id) => !knownAreas.has(id))
  ) {
    return null;
  }
  return { areaIds, rentBasis };
}
