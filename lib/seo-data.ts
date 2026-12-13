/**
 * Data helpers used exclusively by SEO landing pages.
 * All functions are pure / synchronous so pages can call them at
 * build time inside generateStaticParams and generateMetadata.
 */

import { NEIGHBOURHOODS } from "@/lib/data/neighbourhoods";
import { DESTINATIONS } from "@/lib/data/destinations";
import { commuteSourceLabel, LONDON_BOROUGHS } from "@/lib/commute-details";
import { STATIC_COMMUTE_TIMES } from "@/lib/commute";
import { PERSONALITY_SCORERS } from "@/lib/personalities";
import {
  ROOM_REGION_AVERAGE_GBP,
  ROOM_AREA_OVERRIDES_GBP,
  rentRegionForArea,
} from "@/lib/data/rent-market";
import { similarAreasFor, type SimilarAreaGroups } from "@/lib/similarity";
import { zonesOf } from "@/lib/centrality";
import { CONTENT_YEAR, POLICY_LAST_UPDATED } from "@/lib/site-config";
import { RENT_MARKET_REVIEW_AS_OF } from "@/lib/data/rent-market";
import { COUNCIL_TAX_AS_OF } from "@/lib/data/council-tax";
import { PLANNING_REVIEW, PLANNING_TOOLS } from "@/lib/planning-tools";
import { TRAVEL_REVIEW, TRAVEL_TOOLS } from "@/lib/travel-lab";
import { AREA_REVIEW, EVIDENCE_TOPICS } from "@/lib/area-evidence";
import { LONDON_DECISION_BUILD_DATE, LONDON_DECISION_ROUTES } from "@/lib/london-scenario";
import { GUIDES, guidesLastUpdated } from "@/lib/data/guides";
import type {
  CommuteEstimateSource,
  Neighbourhood,
  LifestyleScores,
  PersonalityKey,
} from "@/lib/types";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://london-borough.vercel.app";

export type IndexableRoute = {
  path: string;
  priority: number;
  changefreq: "daily" | "weekly" | "monthly" | "yearly";
  /**
   * ISO date this route's underlying content last actually changed.
   *
   * Deliberately NOT the build date. Stamping every URL with "today" on
   * every request — which this sitemap used to do — teaches Google that
   * our lastmod carries no information, and the signal is then ignored
   * exactly when a real rent revision needs picking up.
   */
  lastmod: string;
};

/**
 * Content review dates that drive sitemap lastmod. Each cluster points at
 * the dated dataset or copy revision it is actually derived from.
 */
export const CONTENT_REVIEW_DATES = {
  /** Rent figures — the whole rent-derived surface moves with this. */
  rent: RENT_MARKET_REVIEW_AS_OF,
  /** Council tax figures, which the borough pages render. */
  councilTax: COUNCIL_TAX_AS_OF,
  /** Privacy / terms / about copy. */
  policy: POLICY_LAST_UPDATED,
} as const;

/** The later of two ISO dates. */
function laterDate(a: string, b: string): string {
  return a >= b ? a : b;
}

export function absoluteUrl(path: string): string {
  if (path === "/") return SITE_URL;
  return `${SITE_URL}${path}`;
}

/**
 * Typical monthly cost of a room in a shared flat for an area: a hand-set
 * override where we have one, otherwise the postcode-region average.
 * Shared by the salary guides and the neighbourhood pages so a single
 * definition drives every room figure on the site.
 */
export function roomRentFor(n: Neighbourhood): number {
  return (
    ROOM_AREA_OVERRIDES_GBP[n.id] ??
    ROOM_REGION_AVERAGE_GBP[rentRegionForArea(n.id, n.centroid)]
  );
}

export function getIndexableRoutes(): IndexableRoute[] {
  const { rent, councilTax, policy } = CONTENT_REVIEW_DATES;
  // Borough pages render both rent and council tax, so they move with
  // whichever dataset was reviewed most recently.
  const borough = laterDate(rent, councilTax);

  return [
    { path: "/", priority: 1.0, changefreq: "weekly", lastmod: laterDate(rent, LONDON_DECISION_BUILD_DATE) },
    { path: "/neighbourhoods", priority: 0.9, changefreq: "weekly", lastmod: rent },
    { path: "/boroughs", priority: 0.8, changefreq: "weekly", lastmod: borough },
    { path: "/commute", priority: 0.8, changefreq: "weekly", lastmod: laterDate(rent, LONDON_DECISION_BUILD_DATE) },
    { path: "/compare", priority: 0.75, changefreq: "weekly", lastmod: laterDate(rent, LONDON_DECISION_BUILD_DATE) },
    { path: "/couples", priority: 0.8, changefreq: "weekly", lastmod: laterDate(rent, LONDON_DECISION_BUILD_DATE) },
    { path: "/lifestyle", priority: 0.8, changefreq: "weekly", lastmod: rent },
    { path: "/guides", priority: 0.85, changefreq: "monthly", lastmod: laterDate(guidesLastUpdated(), LONDON_DECISION_BUILD_DATE) },
    { path: "/london-rent-index", priority: 0.7, changefreq: "monthly", lastmod: rent },
    { path: "/methodology", priority: 0.75, changefreq: "monthly", lastmod: borough },
    { path: "/salary", priority: 0.7, changefreq: "weekly", lastmod: laterDate(rent, LONDON_DECISION_BUILD_DATE) },
    { path: "/about", priority: 0.6, changefreq: "yearly", lastmod: policy },
    { path: "/contact", priority: 0.6, changefreq: "yearly", lastmod: policy },
    { path: "/privacy", priority: 0.3, changefreq: "yearly", lastmod: policy },
    { path: "/terms", priority: 0.3, changefreq: "yearly", lastmod: policy },
    { path: "/planning", priority: 0.75, changefreq: "monthly", lastmod: PLANNING_REVIEW },
    { path: "/area-evidence", priority: 0.7, changefreq: "monthly", lastmod: AREA_REVIEW },
    ...PLANNING_TOOLS.map(({ id }) => ({ path: `/planning/${id}`, priority: 0.65, changefreq: "monthly" as const, lastmod: PLANNING_REVIEW })),
    ...TRAVEL_TOOLS.map(({ id }) => ({ path: `/travel/${id}`, priority: 0.65, changefreq: "monthly" as const, lastmod: TRAVEL_REVIEW })),
    ...EVIDENCE_TOPICS.map(({ id }) => ({ path: `/area-evidence/${id}`, priority: 0.65, changefreq: "monthly" as const, lastmod: AREA_REVIEW })),
    ...LONDON_DECISION_ROUTES.map(({ path }) => ({ path, priority: 0.75, changefreq: "monthly" as const, lastmod: LONDON_DECISION_BUILD_DATE })),
    ...getAllNeighbourhoodSlugs().map((slug) => ({
      path: `/neighbourhoods/${slug}`,
      priority: 0.9,
      changefreq: "monthly" as const,
      lastmod: laterDate(borough, LONDON_DECISION_BUILD_DATE),
    })),
    ...getAllBoroughSlugs().map((slug) => ({
      path: `/boroughs/${slug}`,
      priority: 0.8,
      changefreq: "monthly" as const,
      lastmod: borough,
    })),
    ...getAllCommuteSlugs().map((slug) => ({
      path: `/commute/${slug}`,
      priority: 0.8,
      changefreq: "monthly" as const,
      lastmod: rent,
    })),
    ...LIFESTYLE_PAGES.map((page) => ({
      path: `/lifestyle/${page.slug}`,
      priority: 0.7,
      changefreq: "monthly" as const,
      lastmod: rent,
    })),
    ...getIndexableCompareSlugs().map((slug) => ({
      path: `/compare/${slug}`,
      priority: 0.6,
      changefreq: "monthly" as const,
      lastmod: ["wimbledon-vs-putney", "bermondsey-vs-elephant-castle"].includes(slug) ? LONDON_DECISION_BUILD_DATE : rent,
    })),
    ...GUIDES.map((guide) => ({
      path: `/guides/${guide.slug}`,
      priority: 0.8,
      changefreq: "monthly" as const,
      lastmod: guide.updated,
    })),
  ];
}

// ──────────────────────────────────────────────────────────────────
// Shared helpers
// ──────────────────────────────────────────────────────────────────

export function boroughSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function avg(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// ──────────────────────────────────────────────────────────────────
// Borough pages  →  /boroughs/[slug]
// ──────────────────────────────────────────────────────────────────

export type BoroughPageData = {
  slug: string;
  name: string;
  neighbourhoods: Neighbourhood[];
  avgOneBedRent: number;
  minOneBedRent: number;
  maxOneBedRent: number;
  avgTwoBedRent: number;
  transportLines: string[];
  avgLifestyle: LifestyleScores;
  topStrengths: string[];
  topTradeoffs: string[];
  zoneRange: number[];
  nearbyBoroughs: string[];
};

const LIFESTYLE_KEYS: (keyof LifestyleScores)[] = [
  "livelyVsQuiet",
  "greenSpace",
  "nightlife",
  "cafeDensity",
  "gymDensity",
  "walkability",
  "foodScene",
  "youngProfessionalDensity",
  "safety",
  "connectivity",
];

export function getAllBoroughSlugs(): string[] {
  return LONDON_BOROUGHS.map(boroughSlug);
}

export function getBoroughPageData(slug: string): BoroughPageData | null {
  const boroughName = LONDON_BOROUGHS.find((b) => boroughSlug(b) === slug);
  if (!boroughName) return null;

  const neighbourhoods = NEIGHBOURHOODS.filter((n) =>
    n.borough
      .split("/")
      .map((p) => p.trim())
      .includes(boroughName),
  );
  if (neighbourhoods.length === 0) return null;

  const oneBeds = neighbourhoods.map((n) => n.rent.oneBedMedianGbp);
  const twoBeds = neighbourhoods.map((n) => n.rent.twoBedMedianGbp);

  const avgLifestyle = Object.fromEntries(
    LIFESTYLE_KEYS.map((k) => [
      k,
      Math.round(avg(neighbourhoods.map((n) => n.lifestyle[k]))),
    ]),
  ) as LifestyleScores;

  const allStrengths = [
    ...new Set(neighbourhoods.flatMap((n) => n.strengths)),
  ].slice(0, 5);
  const allTradeoffs = [
    ...new Set(neighbourhoods.flatMap((n) => n.tradeoffs)),
  ].slice(0, 4);
  const transportLines = [
    ...new Set(
      neighbourhoods.flatMap((n) =>
        n.mainStations.flatMap((s) => s.lines),
      ),
    ),
  ].slice(0, 8);
  const allZones = [
    ...new Set(neighbourhoods.flatMap((n) => zonesOf(n))),
  ].sort((a, b) => a - b);

  // Nearby boroughs: closest by centroid of the borough itself
  const boroughCentroid = {
    lat: avg(neighbourhoods.map((n) => n.centroid.lat)),
    lng: avg(neighbourhoods.map((n) => n.centroid.lng)),
  };
  const nearbyBoroughs = LONDON_BOROUGHS.filter((b) => b !== boroughName)
    .map((b) => {
      const bNeighbourhoods = NEIGHBOURHOODS.filter((n) =>
        n.borough
          .split("/")
          .map((p) => p.trim())
          .includes(b),
      );
      if (bNeighbourhoods.length === 0) return { name: b, dist: Infinity };
      const bCentroid = {
        lat: avg(bNeighbourhoods.map((n) => n.centroid.lat)),
        lng: avg(bNeighbourhoods.map((n) => n.centroid.lng)),
      };
      return { name: b, dist: haversineKm(boroughCentroid, bCentroid) };
    })
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 4)
    .map((b) => boroughSlug(b.name));

  return {
    slug,
    name: boroughName,
    neighbourhoods,
    avgOneBedRent: Math.round(avg(oneBeds) / 25) * 25,
    minOneBedRent: Math.min(...oneBeds),
    maxOneBedRent: Math.max(...oneBeds),
    avgTwoBedRent: Math.round(avg(twoBeds) / 25) * 25,
    transportLines,
    avgLifestyle,
    topStrengths: allStrengths,
    topTradeoffs: allTradeoffs,
    zoneRange: allZones,
    nearbyBoroughs,
  };
}

// ──────────────────────────────────────────────────────────────────
// Commute pages  →  /commute/[slug]
// ──────────────────────────────────────────────────────────────────

export type CommuteNeighbourhood = {
  id: string;
  name: string;
  borough: string;
  minutes: number;
  isEstimate: boolean;
  source: CommuteEstimateSource;
  sourceLabel: string;
  oneBedRent: number;
  transportLines: string[];
  summary: string;
};

export type CommuteBand = {
  label: string;
  maxMinutes: number;
  neighbourhoods: CommuteNeighbourhood[];
};

export type CommutePageData = {
  destinationId: string;
  destinationLabel: string;
  destinationCentroid: { lat: number; lng: number };
  bands: CommuteBand[];
  topPicks: CommuteNeighbourhood[];
  decisionPicks: CommuteDecisionPick[];
  valueTradeOff: CommuteValueTradeOff | null;
};

export type CommuteDecisionPick = {
  label: string;
  neighbourhood: CommuteNeighbourhood;
  reason: string;
};

export type CommuteValueTradeOff = {
  cheaperArea: CommuteNeighbourhood;
  fasterArea: CommuteNeighbourhood;
  monthlySaving: number;
  extraMinutes: number;
};

export function getAllCommuteSlugs(): string[] {
  return DESTINATIONS.map((d) => d.id);
}

export function getCommutePageData(slug: string): CommutePageData | null {
  const destination = DESTINATIONS.find((d) => d.id === slug);
  if (!destination) return null;

  const TRANSIT_KMH = 25;
  const minPerKm = 60 / TRANSIT_KMH;

  const withTimes: CommuteNeighbourhood[] = NEIGHBOURHOODS.map((n) => {
    const staticTime = STATIC_COMMUTE_TIMES[n.id]?.[slug];
    const isEstimate = staticTime == null;
    const source: CommuteEstimateSource = isEstimate
      ? "distanceHeuristic"
      : "staticMatrix";
    const minutes = staticTime
      ?? Math.max(10, Math.round(haversineKm(n.centroid, destination.centroid) * minPerKm));

    return {
      id: n.id,
      name: n.name,
      borough: n.borough,
      minutes,
      isEstimate,
      source,
      sourceLabel: commuteSourceLabel(source),
      oneBedRent: n.rent.oneBedMedianGbp,
      transportLines: n.mainStations.flatMap((s) => s.lines).slice(0, 3),
      summary: n.summary,
    };
  }).sort((a, b) => a.minutes - b.minutes);

  const BAND_DEFS: { label: string; maxMinutes: number }[] = [
    { label: "Under 20 minutes", maxMinutes: 20 },
    { label: "20–30 minutes", maxMinutes: 30 },
    { label: "30–45 minutes", maxMinutes: 45 },
    { label: "45–60 minutes", maxMinutes: 60 },
  ];

  let remaining = [...withTimes];
  const bands: CommuteBand[] = BAND_DEFS.map(({ label, maxMinutes }, i) => {
    const prevMax = i === 0 ? 0 : BAND_DEFS[i - 1].maxMinutes;
    const inBand = remaining.filter(
      (n) => n.minutes > prevMax && n.minutes <= maxMinutes,
    );
    remaining = remaining.filter((n) => n.minutes > maxMinutes);
    return { label, maxMinutes, neighbourhoods: inBand };
  }).filter((b) => b.neighbourhoods.length > 0);

  const topPicks = withTimes.slice(0, 6);
  const decisionPicks = commuteDecisionPicks(withTimes);
  const valueTradeOff = commuteValueTradeOff(withTimes);

  return {
    destinationId: destination.id,
    destinationLabel: destination.label,
    destinationCentroid: destination.centroid,
    bands,
    topPicks,
    decisionPicks,
    valueTradeOff,
  };
}

function commuteDecisionPicks(
  neighbourhoods: CommuteNeighbourhood[],
): CommuteDecisionPick[] {
  const picks: CommuteDecisionPick[] = [];
  const seen = new Set<string>();
  const viable = neighbourhoods.filter((n) => n.minutes <= 60);

  function add(
    label: string,
    neighbourhood: CommuteNeighbourhood | undefined,
    reason: string,
  ) {
    if (!neighbourhood || seen.has(neighbourhood.id)) return;
    picks.push({ label, neighbourhood, reason });
    seen.add(neighbourhood.id);
  }

  add(
    "Fastest commute",
    neighbourhoods[0],
    "Shortest estimated public-transport time in the current dataset.",
  );
  add(
    "Best value",
    [...viable].sort(
      (a, b) => a.oneBedRent - b.oneBedRent || a.minutes - b.minutes,
    )[0],
    "Lowest 1-bed rent among areas with a broadly viable commute.",
  );
  add(
    "Cheapest viable option",
    [...neighbourhoods].sort(
      (a, b) => a.oneBedRent - b.oneBedRent || a.minutes - b.minutes,
    )[0],
    "Lowest modelled 1-bed rent, with commute time shown so the trade-off is visible.",
  );
  add(
    "Lower-uncertainty estimate",
    neighbourhoods.find((n) => n.source === "staticMatrix"),
    "Uses the reviewed static commute matrix rather than the distance fallback.",
  );

  return picks.slice(0, 4);
}

function commuteValueTradeOff(
  neighbourhoods: CommuteNeighbourhood[],
): CommuteValueTradeOff | null {
  const fasterArea = neighbourhoods[0];
  const cheaperArea = neighbourhoods
    .filter((n) => n.minutes <= 60 && n.oneBedRent < fasterArea.oneBedRent)
    .sort((a, b) => {
      const savingA = fasterArea.oneBedRent - a.oneBedRent;
      const savingB = fasterArea.oneBedRent - b.oneBedRent;
      if (savingA !== savingB) return savingB - savingA;
      return a.minutes - b.minutes;
    })[0];

  if (!cheaperArea) return null;

  return {
    cheaperArea,
    fasterArea,
    monthlySaving: fasterArea.oneBedRent - cheaperArea.oneBedRent,
    extraMinutes: Math.max(0, cheaperArea.minutes - fasterArea.minutes),
  };
}

// ──────────────────────────────────────────────────────────────────
// Salary data  →  the /salary table (per-level pages retired Sept 2026)
// ──────────────────────────────────────────────────────────────────

export const SALARY_LEVELS = [
  25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 80000,
  90000, 100000, 120000, 150000,
] as const;
export type SalaryLevel = (typeof SALARY_LEVELS)[number];

// England & Wales income tax and Class 1 employee National Insurance.
const PERSONAL_ALLOWANCE = 12570;
const BASIC_CEILING = 50270;
const ADDITIONAL_THRESHOLD = 125140;
/** Personal allowance tapers by £1 for every £2 earned above this. */
const TAPER_START = 100000;

/**
 * Monthly take-home pay from a gross annual salary.
 *
 * Models the personal allowance taper between £100,000 and £125,140 and the
 * 45% additional rate, both of which matter now that SALARY_LEVELS runs to
 * £150,000. Between £100k and £125,140 the taper produces an effective
 * marginal rate of about 60%, which is the single most counter-intuitive
 * part of the UK system and the reason a £120k salary buys much less extra
 * rent than the headline suggests.
 *
 * Deliberately excludes pension contributions, student loan repayments,
 * salary sacrifice and Scottish rates. The methodology page says so.
 */
export function ukTakeHomeMonthly(grossAnnual: number): number {
  // Personal allowance taper: £1 lost for every £2 above £100,000.
  const allowance =
    grossAnnual <= TAPER_START
      ? PERSONAL_ALLOWANCE
      : Math.max(0, PERSONAL_ALLOWANCE - (grossAnnual - TAPER_START) / 2);

  const taxable = Math.max(0, grossAnnual - allowance);

  // Band ceilings are measured in taxable income above the allowance, so the
  // taper correctly pushes more income into the higher bands as it bites.
  const basicBand = Math.max(0, BASIC_CEILING - PERSONAL_ALLOWANCE);
  const higherBand = Math.max(0, ADDITIONAL_THRESHOLD - BASIC_CEILING);

  let tax = 0;
  tax += Math.min(taxable, basicBand) * 0.2;
  tax += Math.min(Math.max(taxable - basicBand, 0), higherBand) * 0.4;
  tax += Math.max(taxable - basicBand - higherBand, 0) * 0.45;

  // NI is unaffected by the allowance taper: 8% to the upper earnings
  // limit, 2% above it.
  let ni = 0;
  if (grossAnnual > PERSONAL_ALLOWANCE) {
    ni += (Math.min(grossAnnual, BASIC_CEILING) - PERSONAL_ALLOWANCE) * 0.08;
  }
  if (grossAnnual > BASIC_CEILING) {
    ni += (grossAnnual - BASIC_CEILING) * 0.02;
  }

  return Math.round((grossAnnual - tax - ni) / 12);
}

export type AffordableArea = {
  id: string;
  name: string;
  borough: string;
  oneBedRent: number;
  rentAsPct: number;
  zones: number[];
  lines: string[];
  summary: string;
};

/** An area costed as a room in a shared flat rather than a whole one-bed. */
export type RoomShareArea = {
  id: string;
  name: string;
  borough: string;
  roomRent: number;
  roomAsPct: number;
  zones: number[];
  lines: string[];
  summary: string;
};

export type SalaryPageData = {
  salary: number;
  takeHomeMonthly: number;
  budget33: number;
  budget35: number;
  comfortable: AffordableArea[];
  stretch: AffordableArea[];
  /** Cheapest room-share options, always populated, ascending by rent. */
  roomShare: RoomShareArea[];
  /** Rooms that fit inside the 35% guideline. May be empty on low salaries. */
  roomShareWithinBudget: RoomShareArea[];
  /** The single cheapest one-bed anywhere, for honest "what it'd take" framing. */
  cheapestOneBed: AffordableArea | null;
};

export function getSalaryPageData(salary: number): SalaryPageData {
  const takeHome = ukTakeHomeMonthly(salary);
  const budget33 = Math.round(takeHome * 0.33);
  const budget35 = Math.round(takeHome * 0.35);

  const comfortable: AffordableArea[] = [];
  const stretch: AffordableArea[] = [];
  const allOneBed: AffordableArea[] = [];
  const roomShare: RoomShareArea[] = [];

  for (const n of NEIGHBOURHOODS) {
    const rent = n.rent.oneBedMedianGbp;
    const lines = n.mainStations.flatMap((s) => s.lines).slice(0, 3);
    const item: AffordableArea = {
      id: n.id,
      name: n.name,
      borough: n.borough,
      oneBedRent: rent,
      rentAsPct: Math.round((rent / takeHome) * 100),
      zones: zonesOf(n),
      lines,
      summary: n.summary,
    };
    allOneBed.push(item);
    if (rent <= budget35) comfortable.push(item);
    else if (rent <= Math.round(takeHome * 0.42)) stretch.push(item);

    const room = roomRentFor(n);
    roomShare.push({
      id: n.id,
      name: n.name,
      borough: n.borough,
      roomRent: room,
      roomAsPct: Math.round((room / takeHome) * 100),
      zones: zonesOf(n),
      lines,
      summary: n.summary,
    });
  }

  comfortable.sort((a, b) => a.oneBedRent - b.oneBedRent);
  stretch.sort((a, b) => a.oneBedRent - b.oneBedRent);
  allOneBed.sort((a, b) => a.oneBedRent - b.oneBedRent);
  roomShare.sort((a, b) => a.roomRent - b.roomRent);

  return {
    salary,
    takeHomeMonthly: takeHome,
    budget33,
    budget35,
    comfortable,
    stretch: stretch.slice(0, 12),
    roomShare: roomShare.slice(0, 8),
    roomShareWithinBudget: roomShare.filter((r) => r.roomRent <= budget35),
    cheapestOneBed: allOneBed[0] ?? null,
  };
}

// ──────────────────────────────────────────────────────────────────
// Lifestyle pages  →  /lifestyle/[slug]
// ──────────────────────────────────────────────────────────────────

export type LifestylePageDef = {
  slug: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  scoreFn: (s: LifestyleScores) => number;
  /**
   * Optional: rank by a whole-neighbourhood metric (e.g. rent) instead of a
   * lifestyle score. When present, `score` holds this raw value.
   */
  rankFn?: (n: Neighbourhood) => number;
  /** How the score column is rendered: an abstract 0–100 score, or £/month. */
  unit?: "score" | "gbp";
  /** Also show a "least" tail (used by the rent ranking for cheapest areas). */
  showLeast?: boolean;
  /**
   * Which rent figure to show alongside each area. Defaults to the one-bed,
   * but the families ranking shows two-beds because that is the number that
   * actually decides the question for its readers.
   */
  rentColumn?: "oneBed" | "twoBed";
};

export const LIFESTYLE_PAGES: LifestylePageDef[] = [
  {
    slug: "runners",
    h1: "Best London neighbourhoods for runners",
    metaTitle: `Best London neighbourhoods for runners (${CONTENT_YEAR} guide)`,
    metaDescription:
      "Green space, parks and runnable streets — the best areas in London for runners, ranked by access to open space and walkability.",
    intro:
      "If you run regularly, where you live matters. The best neighbourhoods for runners combine easy access to parks, safe streets, and flat or interesting terrain. These areas score highest for green space, walkability, and safety.",
    scoreFn: (s) =>
      (s.greenSpace * 0.4 + s.walkability * 0.3 + s.gymDensity * 0.2 + s.safety * 0.1) / 10,
  },
  {
    slug: "young-professionals",
    h1: "Best London neighbourhoods for young professionals",
    metaTitle: `Best London neighbourhoods for young professionals (${CONTENT_YEAR})`,
    metaDescription:
      "Fast commutes, a professional crowd and a good social scene — the best London areas for young professionals, ranked.",
    intro:
      "Young professionals want proximity to their office, somewhere with other people like them, and enough going on after 6pm. These areas combine strong connectivity, a high professional density, and a solid food and café scene.",
    scoreFn: (s) =>
      (s.youngProfessionalDensity * 0.3 +
        s.connectivity * 0.25 +
        s.cafeDensity * 0.15 +
        s.foodScene * 0.15 +
        s.safety * 0.15) /
      10,
  },
  {
    slug: "nightlife",
    h1: "Best London neighbourhoods for nightlife",
    metaTitle: `Best London neighbourhoods for nightlife (${CONTENT_YEAR} guide)`,
    metaDescription:
      "Bars, clubs, live music and late-night food — the best areas in London for nightlife, ranked by scene quality.",
    intro:
      "These are the areas where the nights actually go somewhere. High nightlife scores mean a density of bars, clubs, and late-night restaurants — not just a Wetherspoons and a kebab shop.",
    scoreFn: (s) =>
      (s.nightlife * 0.4 + s.livelyVsQuiet * 0.25 + s.foodScene * 0.2 + s.cafeDensity * 0.15) /
      10,
  },
  {
    slug: "foodies",
    h1: "Best London neighbourhoods for food lovers",
    metaTitle: `Best London neighbourhoods for foodies (${CONTENT_YEAR} guide)`,
    metaDescription:
      "Independent restaurants, food markets, and café culture — the best areas in London for food lovers, ranked.",
    intro:
      "London has some of the best food in the world, but it's unevenly distributed. These neighbourhoods score highest for restaurant diversity, market culture, and café density — the areas where eating well is part of everyday life.",
    scoreFn: (s) =>
      (s.foodScene * 0.45 + s.cafeDensity * 0.3 + s.walkability * 0.15 + s.livelyVsQuiet * 0.1) /
      10,
  },
  {
    slug: "fitness",
    h1: "Best London neighbourhoods for fitness",
    metaTitle: `Best London neighbourhoods for fitness (${CONTENT_YEAR} guide)`,
    metaDescription:
      "Gyms, parks, green space and healthy infrastructure — the best areas in London for fitness-focused people.",
    intro:
      "Whether it's the daily gym session, the park run, or the weekend bike ride, these areas make staying active easy. They combine high gym density with access to green space and a community that prioritises health.",
    scoreFn: (s) =>
      (s.gymDensity * 0.4 + s.greenSpace * 0.3 + s.walkability * 0.2 + s.safety * 0.1) / 10,
  },
  {
    slug: "social",
    h1: "Best London neighbourhoods for a social life",
    metaTitle: `Best London neighbourhoods for a social life (${CONTENT_YEAR})`,
    metaDescription:
      "Cafés, bars, young professionals and things happening — the best London areas for people who value an active social life.",
    intro:
      "A good social life in London isn't just about the bars — it's about density of people, places to eat, things to do during the week, and running into the same faces. These areas deliver all of it.",
    scoreFn: PERSONALITY_SCORERS.social,
  },
  {
    slug: "chill",
    h1: "Best quiet London neighbourhoods",
    metaTitle: `Best quiet London neighbourhoods to live in (${CONTENT_YEAR} guide)`,
    metaDescription:
      "Green, safe and genuinely calm — the best quiet areas in London to live, for people who want peace after a long day.",
    intro:
      "Not everyone wants to live in the noise. These neighbourhoods trade the buzz for green space, safety, and a quieter rhythm — without necessarily sacrificing good commute access.",
    scoreFn: PERSONALITY_SCORERS.chill,
  },
  {
    slug: "balanced",
    h1: "Best all-round London neighbourhoods",
    metaTitle: `Best all-round London neighbourhoods (${CONTENT_YEAR} guide)`,
    metaDescription:
      "No extreme trade-offs — the most well-rounded places to live in London, scoring well across commute, green space, food, safety and social life.",
    intro:
      "Some people don't have a strong preference — they just want somewhere that does everything reasonably well. These are the most well-rounded neighbourhoods in London on lifestyle scores alone: decent on nightlife, good on green space, solid on transport. Rent is not part of the score, so check the figure beside each one.",
    scoreFn: PERSONALITY_SCORERS.balanced,
  },
  {
    slug: "families",
    h1: "Best London neighbourhoods for families",
    metaTitle: `Best London neighbourhoods for families (${CONTENT_YEAR})`,
    metaDescription:
      "Green space, quieter streets and good transport — the best areas in London for families, ranked, with two-bed rents and the trade-offs for each.",
    intro:
      "Families want different things from London than the young professionals most area guides are written for: outdoor space within walking distance, streets that are calm enough to matter, and a commute that still works when you are doing it around a nursery run. These areas rank highest on green space, safety and walkability, while keeping transport usable. Two-bed rents are shown for each, because that is the number that actually decides it.",
    scoreFn: (s) =>
      (s.greenSpace * 0.3 +
        s.safety * 0.28 +
        s.walkability * 0.17 +
        s.connectivity * 0.15 +
        (10 - s.livelyVsQuiet) * 0.1) /
      10,
    rentColumn: "twoBed",
  },
  {
    slug: "expensive",
    h1: "Most and least expensive London neighbourhoods",
    metaTitle: `Most & least expensive London neighbourhoods (${CONTENT_YEAR})`,
    metaDescription:
      "London neighbourhoods ranked by median one-bed rent — the most expensive areas and the cheapest, with the real monthly figures behind each.",
    intro:
      "Ranked purely by median one-bed asking rent across the areas we track. Top of the list is the priciest; scroll down for the cheapest places to rent in London.",
    // scoreFn is unused when rankFn is set, but the type requires it.
    scoreFn: () => 0,
    rankFn: (n) => n.rent.oneBedMedianGbp,
    unit: "gbp",
    showLeast: true,
  },
];

export type ScoredNeighbourhoodEntry = {
  neighbourhood: Neighbourhood;
  score: number;
  rank: number;
};

export function getLifestylePageData(slug: string): {
  page: LifestylePageDef;
  ranked: ScoredNeighbourhoodEntry[];
} | null {
  const page = LIFESTYLE_PAGES.find((p) => p.slug === slug);
  if (!page) return null;

  const scoreOf = page.rankFn
    ? (n: Neighbourhood) => page.rankFn!(n)
    : (n: Neighbourhood) => Math.round(page.scoreFn(n.lifestyle) * 100);

  const ranked = NEIGHBOURHOODS.map((n) => ({
    neighbourhood: n,
    score: scoreOf(n),
    rank: 0,
  }))
    .sort((a, b) => b.score - a.score)
    .map((e, i) => ({ ...e, rank: i + 1 }));

  return { page, ranked };
}

// ──────────────────────────────────────────────────────────────────
// London-wide rent stats — used by the "is it expensive?" copy and the
// rent-index asset. All derived from NEIGHBOURHOODS, no external data.
// ──────────────────────────────────────────────────────────────────

function median(sortedAsc: number[]): number {
  const m = Math.floor(sortedAsc.length / 2);
  return sortedAsc.length % 2 === 1
    ? sortedAsc[m]
    : Math.round((sortedAsc[m - 1] + sortedAsc[m]) / 2);
}

export function londonRentMedians(): {
  oneBed: number;
  twoBed: number;
  count: number;
} {
  const one = NEIGHBOURHOODS.map((n) => n.rent.oneBedMedianGbp).sort(
    (a, b) => a - b,
  );
  const two = NEIGHBOURHOODS.map((n) => n.rent.twoBedMedianGbp).sort(
    (a, b) => a - b,
  );
  return { oneBed: median(one), twoBed: median(two), count: NEIGHBOURHOODS.length };
}

/**
 * Where a lifestyle score sits among all tracked areas.
 *
 * Deliberately not a percentile. These are coarse 0–10 review scores and
 * several dimensions only use part of the range — safety, for instance,
 * spans 5 to 9 — so a percentile reports "above 0% of areas" for anything
 * on the floor, which reads as a damning verdict on what is really a
 * six-way tie. Counting ties explicitly is both honest and more useful.
 */
export function lifestyleStanding(
  key: keyof LifestyleScores,
  value: number,
): {
  min: number;
  max: number;
  sameOrLower: number;
  higher: number;
  total: number;
} {
  const all = NEIGHBOURHOODS.map((n) => n.lifestyle[key]);
  return {
    min: Math.min(...all),
    max: Math.max(...all),
    sameOrLower: all.filter((v) => v <= value).length,
    higher: all.filter((v) => v > value).length,
    total: all.length,
  };
}

/** Percentile (0–100) of a one-bed rent among all tracked areas; higher = pricier. */
export function oneBedRentPercentile(value: number): number {
  const all = NEIGHBOURHOODS.map((n) => n.rent.oneBedMedianGbp);
  const below = all.filter((v) => v < value).length;
  return Math.round((below / all.length) * 100);
}

// ──────────────────────────────────────────────────────────────────
// Comparison pages  →  /compare/[slug]
// ──────────────────────────────────────────────────────────────────

export type ComparePageData = {
  slug: string;
  a: Neighbourhood;
  b: Neighbourhood;
  rentDiff: number;
  rentWinner: string | null;
  lifestyleWinner: string | null;
  connectivityWinner: string | null;
  safetyWinner: string | null;
  greenWinner: string | null;
  nightlifeWinner: string | null;
  overallRecommendation: string;
};

export type CompareIndexSection = {
  title: string;
  description: string;
  slugs: string[];
};

function lifestyleTotal(s: LifestyleScores): number {
  return Object.values(s).reduce((sum, v) => sum + v, 0);
}

function winnerId(
  aValue: number,
  bValue: number,
  aId: string,
  bId: string,
): string | null {
  if (aValue === bValue) return null;
  return aValue > bValue ? aId : bId;
}

export function getComparePageData(slug: string): ComparePageData | null {
  const vsIndex = slug.lastIndexOf("-vs-");
  if (vsIndex === -1) return null;

  const slugA = slug.slice(0, vsIndex);
  const slugB = slug.slice(vsIndex + 4);

  const a = NEIGHBOURHOODS.find((n) => n.id === slugA);
  const b = NEIGHBOURHOODS.find((n) => n.id === slugB);
  if (!a || !b) return null;

  const rentDiff = b.rent.oneBedMedianGbp - a.rent.oneBedMedianGbp;
  const rentWinner = winnerId(
    b.rent.oneBedMedianGbp,
    a.rent.oneBedMedianGbp,
    a.id,
    b.id,
  );
  const lifestyleWinner = winnerId(
    lifestyleTotal(a.lifestyle),
    lifestyleTotal(b.lifestyle),
    a.id,
    b.id,
  );
  const connectivityWinner = winnerId(
    a.lifestyle.connectivity,
    b.lifestyle.connectivity,
    a.id,
    b.id,
  );
  const safetyWinner = winnerId(
    a.lifestyle.safety,
    b.lifestyle.safety,
    a.id,
    b.id,
  );
  const greenWinner = winnerId(
    a.lifestyle.greenSpace,
    b.lifestyle.greenSpace,
    a.id,
    b.id,
  );
  const nightlifeWinner = winnerId(
    a.lifestyle.nightlife,
    b.lifestyle.nightlife,
    a.id,
    b.id,
  );

  // Simple overall recommendation
  const aScore =
    (a.lifestyle.connectivity + a.lifestyle.safety + a.lifestyle.youngProfessionalDensity) / 3;
  const bScore =
    (b.lifestyle.connectivity + b.lifestyle.safety + b.lifestyle.youngProfessionalDensity) / 3;

  let overallRecommendation: string;
  if (rentDiff === 0 && Math.abs(aScore - bScore) < 0.05) {
    overallRecommendation = `${a.name} and ${b.name} are closely matched on price and the core decision scores; the better choice depends on your priorities.`;
  } else if (rentDiff === 0 && aScore > bScore) {
    overallRecommendation = `${a.name} scores higher on the core decision measures while average one-bed rent is the same.`;
  } else if (rentDiff === 0) {
    overallRecommendation = `${b.name} scores higher on the core decision measures while average one-bed rent is the same.`;
  } else if (a.rent.oneBedMedianGbp < b.rent.oneBedMedianGbp && aScore >= bScore - 0.5) {
    overallRecommendation = `${a.name} offers better value — similar or better scores at a lower rent.`;
  } else if (b.rent.oneBedMedianGbp < a.rent.oneBedMedianGbp && bScore >= aScore - 0.5) {
    overallRecommendation = `${b.name} offers better value — similar or better scores at a lower rent.`;
  } else if (aScore > bScore) {
    overallRecommendation = `${a.name} scores higher overall, though it comes at a rent premium over ${b.name}.`;
  } else {
    overallRecommendation = `${b.name} scores higher overall, though ${a.name} may offer better affordability.`;
  }

  return {
    slug,
    a,
    b,
    rentDiff,
    rentWinner,
    lifestyleWinner,
    connectivityWinner,
    safetyWinner,
    greenWinner,
    nightlifeWinner,
    overallRecommendation,
  };
}

const NEIGHBOURHOOD_ORDER = new Map(
  NEIGHBOURHOODS.map((n, index) => [n.id, index]),
);

export function comparisonSlugFor(aId: string, bId: string): string {
  const aIndex = NEIGHBOURHOOD_ORDER.get(aId);
  const bIndex = NEIGHBOURHOOD_ORDER.get(bId);
  if (aIndex == null || bIndex == null) return `${aId}-vs-${bId}`;
  return aIndex <= bIndex ? `${aId}-vs-${bId}` : `${bId}-vs-${aId}`;
}

let compareStaticParamsCache: string[] | null = null;
let compareSlugSet: Set<string> | null = null;
let indexableCompareSlugsCache: string[] | null = null;

/** True if `slug` is one of the curated, statically-generated compare pages. */
export function isCompareSlug(slug: string): boolean {
  if (!compareSlugSet) compareSlugSet = new Set(getCompareStaticParams());
  return compareSlugSet.has(slug);
}

export function getCompareStaticParams(): string[] {
  if (compareStaticParamsCache) return compareStaticParamsCache;

  const slugs = new Set<string>();

  // Same-borough pairs
  const byBorough = new Map<string, string[]>();
  for (const n of NEIGHBOURHOODS) {
    const boroughs = n.borough.split("/").map((p) => p.trim());
    for (const b of boroughs) {
      const arr = byBorough.get(b) ?? [];
      arr.push(n.id);
      byBorough.set(b, arr);
    }
  }
  for (const ids of byBorough.values()) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        slugs.add(comparisonSlugFor(ids[i], ids[j]));
      }
    }
  }

  // Similar-rent pairs (within £300/month on 1-bed)
  for (let i = 0; i < NEIGHBOURHOODS.length; i++) {
    for (let j = i + 1; j < NEIGHBOURHOODS.length; j++) {
      const a = NEIGHBOURHOODS[i];
      const b = NEIGHBOURHOODS[j];
      if (Math.abs(a.rent.oneBedMedianGbp - b.rent.oneBedMedianGbp) <= 300) {
        slugs.add(comparisonSlugFor(a.id, b.id));
      }
    }
  }

  compareStaticParamsCache = [...slugs].sort();
  return compareStaticParamsCache;
}

const COMPARE_INDEX_SECTIONS: {
  title: string;
  description: string;
  pairs: [string, string][];
}[] = [
  {
    title: "Classic inner-London decisions",
    description:
      "Popular close-call choices where rent, social life and commute access pull in different directions.",
    pairs: [
      ["clapham", "brixton"],
      ["camden", "islington"],
      ["hackney-central", "dalston"],
      ["peckham", "east-dulwich"],
      ["battersea", "fulham"],
      ["shoreditch", "bethnal-green"],
      ["borough", "bermondsey"],
      ["hammersmith", "shepherds-bush"],
    ],
  },
  {
    title: "Value and commute trade-offs",
    description:
      "Area comparisons for people trying to stretch rent while keeping a realistic commute.",
    pairs: [
      ["walthamstow", "leyton"],
      ["ealing", "acton"],
      ["balham", "streatham"],
      ["finchley", "hendon"],
      ["barking", "ilford"],
      ["croydon", "sutton"],
      ["catford", "lewisham"],
      ["bermondsey", "greenwich"],
    ],
  },
  {
    title: "Leafier places to live",
    description:
      "Head-to-head guides for greener, quieter or more village-like London areas.",
    pairs: [
      ["wimbledon", "putney"],
      ["hampstead", "belsize-park"],
      ["blackheath", "greenwich"],
      ["richmond", "twickenham"],
      ["chiswick", "barnes"],
      ["crystal-palace", "forest-hill"],
      ["highgate", "crouch-end"],
      ["maida-vale", "bayswater"],
    ],
  },
  {
    title: "Most-searched head-to-heads",
    description:
      "The comparisons people search for most, from prime central London to the south London shortlist.",
    pairs: [
      ["wimbledon", "richmond"],
      ["barnes", "richmond"],
      ["chelsea", "mayfair"],
      ["kensington", "mayfair"],
      ["putney", "earlsfield"],
      ["camden", "notting-hill"],
      ["camden", "kentish-town"],
      ["west-hampstead", "belsize-park"],
      ["hackney-central", "shoreditch"],
      ["hackney-central", "brixton"],
      ["peckham", "camberwell"],
      ["peckham", "lewisham"],
      ["highgate", "muswell-hill"],
      ["elephant-castle", "vauxhall"],
      ["elephant-castle", "bermondsey"],
    ],
  },
];

export function getCompareIndexSections(): CompareIndexSection[] {
  const indexable = new Set(getIndexableCompareSlugs());

  return COMPARE_INDEX_SECTIONS.map(({ title, description, pairs }) => ({
    title,
    description,
    slugs: pairs
      .map(([aId, bId]) => comparisonSlugFor(aId, bId))
      .filter((slug) => indexable.has(slug)),
  })).filter((section) => section.slugs.length > 0);
}

export function getIndexableCompareSlugs(): string[] {
  if (indexableCompareSlugsCache) return indexableCompareSlugsCache;

  const available = new Set(getCompareStaticParams());
  const slugs: string[] = [];
  const seen = new Set<string>();

  for (const section of COMPARE_INDEX_SECTIONS) {
    for (const [aId, bId] of section.pairs) {
      const slug = comparisonSlugFor(aId, bId);
      if (!available.has(slug) || seen.has(slug)) continue;
      slugs.push(slug);
      seen.add(slug);
    }
  }

  indexableCompareSlugsCache = slugs;
  return indexableCompareSlugsCache;
}

export function isIndexableCompareSlug(slug: string): boolean {
  return getIndexableCompareSlugs().includes(slug);
}

export function getFeaturedCompareSlugs(limit = 24): string[] {
  return getIndexableCompareSlugs().slice(0, limit);
}

// ──────────────────────────────────────────────────────────────────
// Internal link generation helpers
// ──────────────────────────────────────────────────────────────────

export function relatedComparisons(
  neighbourhoodId: string,
  limit = 4,
  options: { indexableOnly?: boolean } = {},
): string[] {
  const available = new Set(
    options.indexableOnly ? getIndexableCompareSlugs() : getCompareStaticParams(),
  );

  return NEIGHBOURHOODS.filter((n) => n.id !== neighbourhoodId)
    .sort((a, b) => {
      const target = NEIGHBOURHOODS.find((n) => n.id === neighbourhoodId)!;
      const rentDiffA = Math.abs(a.rent.oneBedMedianGbp - target.rent.oneBedMedianGbp);
      const rentDiffB = Math.abs(b.rent.oneBedMedianGbp - target.rent.oneBedMedianGbp);
      return rentDiffA - rentDiffB;
    })
    .map((n) => comparisonSlugFor(neighbourhoodId, n.id))
    .filter((slug) => available.has(slug))
    .slice(0, limit)
}

// ──────────────────────────────────────────────────────────────────
// Commute-pair pages  →  /commute/route/[slug]   (slug: `${aId}-to-${bId}`)
//
// Mirrors the curated compare-pair set so the page count stays bounded and
// editorial rather than a full N×N matrix. Times are straight-line estimates
// (same transit-speed proxy the rest of the app uses) and are labelled as
// estimates on the page — there is no station-level routing data.
// ──────────────────────────────────────────────────────────────────

export type CommutePairPageData = {
  slug: string;
  a: Neighbourhood;
  b: Neighbourhood;
  minutes: number;
  distanceKm: number;
  sharedLines: string[];
  compareSlug: string;
  relatedPairSlugs: string[];
};

export function commutePairSlugFor(aId: string, bId: string): string {
  return comparisonSlugFor(aId, bId).replace("-vs-", "-to-");
}

export function getCommutePairPageData(slug: string): CommutePairPageData | null {
  const toIndex = slug.lastIndexOf("-to-");
  if (toIndex === -1) return null;

  const aId = slug.slice(0, toIndex);
  const bId = slug.slice(toIndex + 4);

  const a = NEIGHBOURHOODS.find((n) => n.id === aId);
  const b = NEIGHBOURHOODS.find((n) => n.id === bId);
  if (!a || !b || a.id === b.id) return null;

  const TRANSIT_KMH = 25;
  const minPerKm = 60 / TRANSIT_KMH;
  const distanceKm = haversineKm(a.centroid, b.centroid);
  const minutes = Math.max(10, Math.round(distanceKm * minPerKm));

  const aLines = new Set(a.mainStations.flatMap((s) => s.lines));
  const sharedLines = [
    ...new Set(b.mainStations.flatMap((s) => s.lines)),
  ].filter((l) => aLines.has(l));

  const compareSlug = comparisonSlugFor(a.id, b.id);
  const relatedPairSlugs = relatedComparisons(a.id, 6, { indexableOnly: true })
    .filter((s) => s !== compareSlug)
    .slice(0, 4)
    .map((s) => s.replace("-vs-", "-to-"));

  return {
    slug,
    a,
    b,
    minutes,
    distanceKm,
    sharedLines,
    compareSlug,
    relatedPairSlugs,
  };
}

/**
 * Canonical comparison destination for a retired pair-route URL.
 *
 * Pair-route redirects must not revive the former generated matrix by pointing
 * at a comparison that is no longer indexable. Null means the old route has no
 * equivalent retained page and should be retired rather than sent to a hub.
 */
export function retainedCommutePairCompareSlug(slug: string): string | null {
  const data = getCommutePairPageData(slug);
  return data && isIndexableCompareSlug(data.compareSlug)
    ? data.compareSlug
    : null;
}

// ──────────────────────────────────────────────────────────────────
// Neighbourhood detail pages  →  /neighbourhoods/[slug]
// ──────────────────────────────────────────────────────────────────

export function getAllNeighbourhoodSlugs(): string[] {
  return NEIGHBOURHOODS.map((n) => n.id);
}

export type NeighbourhoodBoroughGroup = {
  borough: string;
  neighbourhoods: Neighbourhood[];
};

/**
 * Every neighbourhood, grouped by its primary borough — used by the
 * neighbourhood hub so every neighbourhood page has a link from a
 * high-priority index page.
 */
export function getNeighbourhoodsByBorough(): NeighbourhoodBoroughGroup[] {
  const groups = new Map<string, Neighbourhood[]>();
  for (const n of NEIGHBOURHOODS) {
    const primary = n.borough.split("/")[0].trim();
    const arr = groups.get(primary) ?? [];
    arr.push(n);
    groups.set(primary, arr);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([borough, neighbourhoods]) => ({
      borough,
      neighbourhoods: neighbourhoods.sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

export type NeighbourhoodCommute = {
  destinationId: string;
  destinationLabel: string;
  minutes: number;
  isEstimate: boolean;
  source: CommuteEstimateSource;
  sourceLabel: string;
};

export type NeighbourhoodPageData = {
  neighbourhood: Neighbourhood;
  commuteTimes: NeighbourhoodCommute[];
  bestDestination: NeighbourhoodCommute;
  topPersonalities: string[];
  similarNeighbourhoods: Neighbourhood[];
  similarAreaGroups: SimilarAreaGroups;
  relatedComparisonSlugs: string[];
};

const PERSONALITY_LABELS: Record<PersonalityKey, string> = {
  lively: "lively, social people who love bars and a buzzing neighbourhood",
  chill: "people who want peace, green space, and a calm base after work",
  sporty: "sporty and fitness-focused people",
  social: "social people who value cafés, food, and community",
  professional: "young professionals and career-focused people",
  balanced: "people looking for a well-rounded area with no major trade-offs",
};

export function getNeighbourhoodPageData(slug: string): NeighbourhoodPageData | null {
  const neighbourhood = NEIGHBOURHOODS.find((n) => n.id === slug);
  if (!neighbourhood) return null;

  const TRANSIT_KMH = 25;
  const minPerKm = 60 / TRANSIT_KMH;

  const commuteTimes: NeighbourhoodCommute[] = DESTINATIONS.map((d) => {
    const staticTime = STATIC_COMMUTE_TIMES[neighbourhood.id]?.[d.id];
    const isEstimate = staticTime == null;
    const source: CommuteEstimateSource = isEstimate
      ? "distanceHeuristic"
      : "staticMatrix";
    const minutes =
      staticTime ??
      Math.max(
        10,
        Math.round(haversineKm(neighbourhood.centroid, d.centroid) * minPerKm),
      );
    return {
      destinationId: d.id,
      destinationLabel: d.label,
      minutes,
      isEstimate,
      source,
      sourceLabel: commuteSourceLabel(source),
    };
  }).sort((a, b) => a.minutes - b.minutes);

  const topPersonalities = (Object.keys(PERSONALITY_SCORERS) as PersonalityKey[])
    .map((key) => ({
      key,
      label: PERSONALITY_LABELS[key],
      score: PERSONALITY_SCORERS[key](neighbourhood.lifestyle),
    }))
    .sort((a, b) => b.score - a.score)
    .filter((p) => p.score >= 0.58)
    .slice(0, 3)
    .map((p) => p.label);

  const similarAreaGroups = similarAreasFor(neighbourhood);
  const similar = similarAreaGroups.mostSimilar.map((item) => item.neighbourhood);

  return {
    neighbourhood,
    commuteTimes,
    bestDestination: commuteTimes[0],
    topPersonalities,
    similarNeighbourhoods: similar,
    similarAreaGroups,
    // Only the curated, indexable pairs — feeds the "Commuting from" links so
    // neighbourhood pages don't mass-link into the thin, uncurated commute-pair
    // long tail (the same scaled-content pattern already fixed on /compare).
    relatedComparisonSlugs: relatedComparisons(neighbourhood.id, 4, {
      indexableOnly: true,
    }),
  };
}
