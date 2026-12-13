export const LONDON_SCENARIO = {
  destinationA: "marylebone",
  destinationB: "bank",
  budget: 950,
  cap: 35,
  rentBasis: "houseShareLowerEnd",
} as const;

export const LONDON_DECISION_ROUTES = [
  { path: "/guides/two-workplaces-one-room-budget", label: "Two workplaces, one room budget" },
  { path: "/guides/room-vs-studio-monthly-cost", label: "Room vs studio cost calculator" },
  { path: "/guides/first-london-flatshare-budget", label: "First London flatshare budget" },
  { path: "/commute/fewer-changes", label: "London commutes with fewer changes" },
] as const;
export const LONDON_DECISION_BUILD_DATE = "2026-12-13";

export function totalMonthlyCost(input: {
  rent: number;
  extraBills: number;
  commute: number;
  billsIncluded: boolean;
}): number {
  const amount = (x: number) => (Number.isFinite(x) ? Math.max(0, x) : 0);
  return Math.round((amount(input.rent) + (input.billsIncluded ? 0 : amount(input.extraBills)) + amount(input.commute)) * 100) / 100;
}

export const FIRST_SHARE_EXAMPLES = [
  { name: "Room with bills bundled", rent: 850, extraBills: 0, commute: 140, billsIncluded: true, reserve: 100 },
  { name: "Room with bills separate", rent: 925, extraBills: 110, commute: 120, billsIncluded: false, reserve: 125 },
  { name: "Costlier room, cheaper journey", rent: 1050, extraBills: 0, commute: 70, billsIncluded: true, reserve: 150 },
];
