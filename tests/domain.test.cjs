const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Module = require("node:module");

const root = path.resolve(__dirname, "..");
const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, isMain, options) {
  if (request.startsWith("@/")) {
    return originalResolveFilename.call(
      this,
      path.join(root, request.slice(2)),
      parent,
      isMain,
      options,
    );
  }
  return originalResolveFilename.call(this, request, parent, isMain, options);
};

const jiti = require("jiti")(__filename);

const {
  affordabilityScore,
  defaultMonthlyRentBudgetGbp,
} = jiti("../lib/affordability.ts");
const {
  approximateIsochrone,
  LONDON_TRANSIT_KMH,
} = jiti("../lib/isochrone.ts");
const {
  DESTINATIONS,
  DESTINATIONS_BY_ID,
} = jiti("../lib/data/destinations.ts");
const {
  isCommuteMinuteCap,
  isLondonLatLng,
  MAX_FALLBACK_REACHABLE,
  parseFallbackReachable,
} = jiti("../lib/validation.ts");
const {
  checkRateLimit,
} = jiti("../lib/rate-limit.ts");
const {
  lifestyleScore,
  scoreAll,
  scoreNeighbourhood,
} = jiti("../lib/scoring.ts");
const {
  comparisonDecision,
  personalResultsSummary,
  recommendationExplanation,
} = jiti("../lib/decision.ts");
const {
  similarAreasFor,
} = jiti("../lib/similarity.ts");
const {
  rankCouplesNeighbourhoods,
} = jiti("../lib/couples.ts");
const {
  readLegacyAreaSelection,
  publicAreaShare,
} = jiti("../lib/share-state.ts");
const {
  selectedRentGbp,
} = jiti("../lib/rent.ts");
const {
  strengthInsights,
  tradeoffInsights,
} = jiti("../lib/insights.ts");
const {
  boroughCoverage,
  commuteSourceLabel,
  commuteRouteSummary,
  displayCommuteMinutes,
  routeSummaryUsesOnlySupportedServices,
} = jiti("../lib/commute-details.ts");
const {
  commuteMinutesFromEstimates,
} = jiti("../lib/commute.ts");
const {
  boroughSummaries,
} = jiti("../lib/boroughs.ts");
const {
  BOROUGH_BOUNDARY_SOURCE_URL,
} = jiti("../lib/data/borough-boundaries.ts");
const {
  NEIGHBOURHOODS,
} = jiti("../lib/data/neighbourhoods.ts");
const {
  londonSampleGrid,
} = jiti("../lib/sample-grid.ts");
const {
  polygonForNeighbourhood,
} = jiti("../lib/data/polygons.ts");
const {
  RENT_MARKET_SOURCES,
} = jiti("../lib/data/rent-market.ts");
const {
  SITE_URL,
  absoluteUrl,
  getAllBoroughSlugs,
  getAllCommuteSlugs,
  getAllNeighbourhoodSlugs,
  getCompareIndexSections,
  getComparePageData,
  getCompareStaticParams,
  getFeaturedCompareSlugs,
  getIndexableCompareSlugs,
  getIndexableRoutes,
  isIndexableCompareSlug,
  retainedCommutePairCompareSlug,
  LIFESTYLE_PAGES,
  SALARY_LEVELS,
  ukTakeHomeMonthly,
} = jiti("../lib/seo-data.ts");

// ── Written profiles ─────────────────────────────────────────────────

const { NEIGHBOURHOOD_PROFILES } = jiti("../lib/data/neighbourhood-profiles.ts");

function wordsOf(paragraphs) {
  return paragraphs.join(" ").split(/\s+/).filter(Boolean);
}

test("every written profile belongs to a real area and clears the word floor", () => {
  const ids = new Set(NEIGHBOURHOODS.map((n) => n.id));
  for (const [id, paragraphs] of Object.entries(NEIGHBOURHOOD_PROFILES)) {
    assert.ok(ids.has(id), `profile for unknown area ${id}`);
    const count = wordsOf(paragraphs).length;
    assert.ok(count >= 250, `${id} profile is ${count} words; the floor is 250`);
    assert.ok(count <= 400, `${id} profile is ${count} words; keep it under 400`);
    assert.ok(paragraphs.length >= 2, `${id} profile needs at least two paragraphs`);
  }
});

test("every London area has a written profile", () => {
  const missing = NEIGHBOURHOODS.map((n) => n.id).filter((id) => !NEIGHBOURHOOD_PROFILES[id]);
  assert.deepEqual(missing, [], `areas without a profile: ${missing.join(", ")}`);
});

test("no two written profiles share an eight-word run", () => {
  // A profile copied from a neighbour and lightly edited is the template
  // problem again, one level down.
  const seen = new Map();
  for (const [id, paragraphs] of Object.entries(NEIGHBOURHOOD_PROFILES)) {
    const words = wordsOf(paragraphs).map((w) => w.toLowerCase().replace(/[^a-z']/g, ""));
    for (let i = 0; i + 8 <= words.length; i++) {
      const run = words.slice(i, i + 8).join(" ");
      const owner = seen.get(run);
      assert.ok(!owner || owner === id, `${id} and ${owner} share "${run}"`);
      seen.set(run, id);
    }
  }
});

// The other London clusters carry written editorial for the same reason
// the area pages carry profiles: without it each page is its template.
const { BOROUGH_EDITORIAL } = jiti("../lib/data/editorial/boroughs.ts");
const { COMMUTE_EDITORIAL } = jiti("../lib/data/editorial/commute.ts");
const { COMPARE_EDITORIAL } = jiti("../lib/data/editorial/compare.ts");
const { LIFESTYLE_EDITORIAL } = jiti("../lib/data/editorial/lifestyle.ts");

for (const [label, editorial, keysFn, floor] of [
  ["borough", BOROUGH_EDITORIAL, () => getAllBoroughSlugs(), 220],
  ["commute destination", COMMUTE_EDITORIAL, () => getAllCommuteSlugs(), 220],
  ["comparison", COMPARE_EDITORIAL, () => getIndexableCompareSlugs(), 220],
  ["lifestyle", LIFESTYLE_EDITORIAL, () => LIFESTYLE_PAGES.map((p) => p.slug), 220],
]) {
  test(`every ${label} page has written editorial above the floor`, () => {
    const keys = keysFn();
    const missing = keys.filter((k) => !editorial[k]);
    assert.deepEqual(missing, [], `${label} pages without editorial: ${missing.join(", ")}`);
    const orphans = Object.keys(editorial).filter((k) => !keys.includes(k));
    assert.deepEqual(orphans, [], `${label} editorial for pages that do not exist: ${orphans.join(", ")}`);
    for (const [key, paragraphs] of Object.entries(editorial)) {
      const count = wordsOf(paragraphs).length;
      assert.ok(count >= floor, `${key} ${label} editorial is ${count} words; the floor is ${floor}`);
    }
  });

  test(`no two ${label} pages share an eight-word run of editorial`, () => {
    const seen = new Map();
    for (const [key, paragraphs] of Object.entries(editorial)) {
      const words = wordsOf(paragraphs).map((w) => w.toLowerCase().replace(/[^a-z']/g, ""));
      for (let i = 0; i + 8 <= words.length; i++) {
        const run = words.slice(i, i + 8).join(" ");
        const owner = seen.get(run);
        assert.ok(!owner || owner === key, `${key} and ${owner} share "${run}"`);
        seen.set(run, key);
      }
    }
  });
}

test("comparison pages describe exact ties without inventing a winner", () => {
  const comparison = getComparePageData("wimbledon-vs-richmond");
  assert.ok(comparison);
  assert.equal(comparison.rentWinner, null);
  assert.equal(comparison.connectivityWinner, null);
  assert.equal(comparison.safetyWinner, null);
  assert.equal(comparison.greenWinner, null);
  assert.match(comparison.overallRecommendation, /same/i);
  assert.doesNotMatch(comparison.overallRecommendation, /lower rent/i);
});

test("the Mayfair–Kensington comparison is a curated canonical page", () => {
  assert.ok(getIndexableCompareSlugs().includes("kensington-vs-mayfair"));
  assert.ok(COMPARE_EDITORIAL["kensington-vs-mayfair"]);
});

test("retired pair routes only redirect to retained comparisons", () => {
  assert.equal(
    retainedCommutePairCompareSlug("kensington-to-mayfair"),
    "kensington-vs-mayfair",
  );
  assert.equal(retainedCommutePairCompareSlug("wimbledon-to-vauxhall"), null);
});

test("comparison rent winner is always the cheaper area", () => {
  const comparison = getComparePageData("mayfair-vs-chelsea");
  assert.ok(comparison);
  const expected =
    comparison.a.rent.oneBedMedianGbp < comparison.b.rent.oneBedMedianGbp
      ? comparison.a.id
      : comparison.b.id;
  assert.equal(comparison.rentWinner, expected);
});
const {
  MONETISATION_PROVIDERS,
  activeProvidersForSlot,
} = jiti("../lib/monetisation.ts");
const { GUIDES } = jiti("../lib/data/guides.ts");
const {
  bandAmounts,
  boroughsByBandD,
  councilTaxForBorough,
} = jiti("../lib/council-tax.ts");
const { BAND_D_BY_BOROUGH } = jiti("../lib/data/council-tax.ts");
const { LONDON_BOROUGHS } = jiti("../lib/commute-details.ts");

const query = {
  destination: { id: "test", label: "Test", centroid: { lat: 51.5, lng: -0.1 } },
  maxCommuteMinutes: 45,
  monthlyRentBudgetGbp: 1500,
  annualSalaryGbp: null,
  rentBasis: "oneBedFlat",
  rentBudgetShareOfTakeHome: 0.35,
  personality: null,
  lifestyleWeights: {},
};

function distanceKm(a, b) {
  const radiusKm = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radiusKm * Math.asin(Math.sqrt(x));
}

const neighbourhood = {
  id: "test-area",
  name: "Test Area",
  borough: "Test",
  centroid: { lat: 51.52, lng: -0.12 },
  transportZones: [2],
  rent: {
    oneBedMedianGbp: 1500,
    twoBedMedianGbp: 2000,
    source: "market_review",
    asOf: "2026-01-01",
  },
  mainStations: [],
  lifestyle: {
    livelyVsQuiet: 8,
    greenSpace: 6,
    nightlife: 7,
    cafeDensity: 9,
    gymDensity: 7,
    walkability: 8,
    foodScene: 8,
    youngProfessionalDensity: 7,
    safety: 6,
    connectivity: 9,
  },
  summary: "",
  strengths: [],
  tradeoffs: [],
  dataQuality: "sourceBacked",
};

test("affordability scoring rewards in-budget rent and tapers over budget", () => {
  assert.equal(affordabilityScore(1200, 1500), 1);
  assert.equal(affordabilityScore(1500, 1500), 1);
  assert.equal(affordabilityScore(2250, 1500), 0.5);
  assert.equal(affordabilityScore(3000, 1500), 0);
  assert.ok(defaultMonthlyRentBudgetGbp(50_000) > 1000);
  assert.ok(defaultMonthlyRentBudgetGbp(50_000, 0.4) > defaultMonthlyRentBudgetGbp(50_000, 0.35));
});

test("lifestyle scoring averages scores without a personality or manual weights", () => {
  const score = lifestyleScore(neighbourhood.lifestyle, query);
  assert.ok(score > 0.7 && score < 0.8);
});

test("advanced weights override personality and strongly demote weak matches", () => {
  const advancedQuery = {
    ...query,
    personality: "balanced",
    lifestyleWeights: { greenSpace: 1 },
  };
  const strong = {
    ...neighbourhood,
    lifestyle: { ...neighbourhood.lifestyle, greenSpace: 10 },
  };
  const weak = {
    ...neighbourhood,
    lifestyle: { ...neighbourhood.lifestyle, greenSpace: 4 },
  };

  const strongScore = scoreNeighbourhood(strong, 30, advancedQuery);
  const weakScore = scoreNeighbourhood(weak, 30, advancedQuery);

  assert.ok(strongScore.lifestyleScore > 0.95);
  assert.ok(weakScore.lifestyleScore < 0.15);
  assert.ok(strongScore.matchScore - weakScore.matchScore > 0.3);
});

test("commute cap excludes neighbourhoods beyond the user threshold", () => {
  const included = scoreNeighbourhood(neighbourhood, 30, query);
  const excluded = scoreNeighbourhood(neighbourhood, 60, query);
  assert.equal(included.isExcluded, false);
  assert.equal(excluded.isExcluded, true);
  assert.equal(excluded.matchScore, 0);
});

test("recommendation score strongly penalises material rent over budget", () => {
  const affordable = {
    ...neighbourhood,
    id: "affordable-area",
    rent: { ...neighbourhood.rent, oneBedMedianGbp: 1300 },
    lifestyle: { ...neighbourhood.lifestyle, greenSpace: 6 },
  };
  const overBudget = {
    ...neighbourhood,
    id: "over-budget-area",
    rent: { ...neighbourhood.rent, oneBedMedianGbp: 1900 },
    lifestyle: { ...neighbourhood.lifestyle, greenSpace: 10 },
  };
  const budgetQuery = {
    ...query,
    monthlyRentBudgetGbp: 1400,
    lifestyleWeights: { greenSpace: 1 },
  };

  const affordableScore = scoreNeighbourhood(affordable, 30, budgetQuery);
  const overBudgetScore = scoreNeighbourhood(overBudget, 30, budgetQuery);

  assert.ok(overBudgetScore.rentVsBudget > 1.25);
  assert.ok(affordableScore.matchScore > overBudgetScore.matchScore);
});

test("decision utilities explain shortlist trade-offs without new data", () => {
  const scored = scoreAll(NEIGHBOURHOODS, {}, query).filter((item) => !item.isExcluded);
  const explanation = recommendationExplanation(scored[0], scored.slice(1), query);
  const comparison = comparisonDecision(scored.slice(0, 3), query);
  const summary = personalResultsSummary(scored, query);

  assert.ok(explanation.bestFeature.length > 0);
  assert.ok(explanation.tradeoff.length > 0);
  assert.ok(comparison.bestFor.length >= 2);
  assert.ok(comparison.recommendation.length > 0);
  assert.ok(summary.priorityBullets.length > 0);
  assert.ok(summary.keyDecision.length > 0);
});

test("similarity engine groups alternatives by more than rent alone", () => {
  const expensiveArea = NEIGHBOURHOODS.reduce((best, area) =>
    area.rent.oneBedMedianGbp > best.rent.oneBedMedianGbp ? area : best,
  );
  const groups = similarAreasFor(expensiveArea);

  assert.ok(groups.mostSimilar.length > 0);
  assert.ok(groups.cheaper.length > 0);
  assert.ok(
    groups.mostSimilar.every(
      (item) =>
        item.neighbourhood.id !== expensiveArea.id &&
        item.reason.length > 0 &&
        item.score > 0,
    ),
  );
  assert.ok(
    groups.cheaper.every(
      (item) =>
        item.neighbourhood.rent.oneBedMedianGbp <=
        expensiveArea.rent.oneBedMedianGbp - 100,
    ),
  );
});

test("couples mode prefers balanced two-person commutes", () => {
  const candidates = ["stratford", "brixton"]
    .map((id) => NEIGHBOURHOODS.find((area) => area.id === id))
    .filter(Boolean);
  assert.equal(candidates.length, 2);

  const ranked = rankCouplesNeighbourhoods(candidates, {
    commuteA: { stratford: 15, brixton: 35 },
    commuteB: { stratford: 75, brixton: 40 },
    maxCommuteA: 45,
    maxCommuteB: 45,
    monthlyRentBudgetGbp: 2600,
    rentBasis: "twoBedFlat",
    sharedQuery: { ...query, monthlyRentBudgetGbp: 2600, rentBasis: "twoBedFlat" },
  });

  assert.equal(ranked[0].neighbourhood.id, "brixton");
  assert.ok(ranked[0].matchScore > ranked[1].matchScore);
  assert.equal(ranked[1].isExcluded, true);
});

test("public shares carry only area IDs and rent type; legacy private inputs are discarded", () => {
  const publicShare = publicAreaShare("https://example.com", "london", ["brixton", "stratford"], "houseShareLowerEnd", (area) => `/neighbourhoods/${area}`);
  const url = new URL(publicShare.url);
  assert.equal(url.pathname, "/results");
  assert.deepEqual(Array.from(url.searchParams.keys()), ["areas", "rent"]);
  assert.equal(url.searchParams.get("areas"), "brixton,stratford");
  const encoded = Buffer.from(JSON.stringify({
    dl: "Private office", lat: 51.5, lng: -0.1, b: 2100, m: 25,
    r: "houseShareLowerEnd", top: ["brixton", "stratford"],
  })).toString("base64url");
  assert.deepEqual(readLegacyAreaSelection(encoded), {
    areaIds: ["brixton", "stratford"], rentBasis: "houseShareLowerEnd",
  });
  assert.equal(readLegacyAreaSelection("bad"), null);
  const regional = publicAreaShare("https://example.com", "manchester", ["chorton"], "houseShareLowerEnd", (area) => `/manchester/neighbourhoods/${area}`);
  assert.equal(regional.text, "https://example.com/manchester/neighbourhoods/chorton");
  assert.equal(regional.url, undefined);
});

test("commute display never falls back to unknown when a destination exists", () => {
  assert.equal(
    displayCommuteMinutes(neighbourhood, null, query) > 0,
    true,
  );
  const route = commuteRouteSummary(neighbourhood, query);
  assert.ok(route.primary.includes("Test"));
  assert.ok(route.legs.length >= 3);
  assert.ok(route.legs.every((leg) => leg.instruction.length > 0));
});

test("known destination route summaries include named services", () => {
  const brixton = NEIGHBOURHOODS.find((n) => n.id === "brixton");
  assert.ok(brixton);
  const route = commuteRouteSummary(
    brixton,
    {
      ...query,
      destination: {
        id: "victoria",
        label: "Victoria",
        centroid: { lat: 51.4952, lng: -0.1441 },
      },
    },
  );
  assert.ok(route.destinationLines.includes("Victoria"));
  assert.ok(route.legs.some((leg) => leg.service?.includes("Victoria")));
  assert.ok(route.routeOptions.length >= 1);
  assert.ok(route.routeOptions[0].label.includes("Best"));
  assert.ok(Array.isArray(route.warnings));
});

test("commute source labels and estimate conversion expose provenance", () => {
  assert.equal(commuteSourceLabel("tflJourneyPlanner"), "TfL duration");
  assert.equal(commuteSourceLabel("staticMatrix"), "reviewed estimate");
  assert.equal(commuteSourceLabel("distanceHeuristic"), "distance estimate");
  assert.equal(commuteSourceLabel(undefined), "typical estimate");

  assert.deepEqual(
    commuteMinutesFromEstimates({
      brixton: { minutes: 18, source: "staticMatrix" },
      stratford: { minutes: 14, source: "tflJourneyPlanner" },
    }),
    { brixton: 18, stratford: 14 },
  );
});

test("route summaries avoid unsupported line-by-line instructions", () => {
  for (const area of NEIGHBOURHOODS) {
    for (const destination of DESTINATIONS) {
      const route = commuteRouteSummary(
        area,
        { ...query, destination },
        "staticMatrix",
      );
      const legs = route.routeOptions.flatMap((option) => option.legs);

      assert.ok(routeSummaryUsesOnlySupportedServices(route, area, destination));
      assert.ok(legs.every((leg) => leg.instruction.length > 0));
      assert.ok(legs.every((leg) => !/^Change at /.test(leg.instruction)));
      assert.ok(
        legs.every(
          (leg) =>
            !/^Take .+ from .+ to .+$/.test(leg.instruction) || Boolean(leg.line),
        ),
      );
    }
  }
});

test("bus-first areas surface transport watch-outs", () => {
  const camberwell = NEIGHBOURHOODS.find((n) => n.id === "camberwell");
  assert.ok(camberwell);
  const route = commuteRouteSummary(
    camberwell,
    {
      ...query,
      destination: {
        id: "london-bridge",
        label: "London Bridge",
        centroid: { lat: 51.505, lng: -0.0865 },
      },
    },
  );
  assert.ok(route.routeOptions.some((option) => option.label === "Backup route"));
  assert.ok(route.warnings.some((warning) => warning.includes("Bus-first")));
});

test("neighbourhood model covers every London borough", () => {
  const coverage = boroughCoverage(NEIGHBOURHOODS);
  assert.deepEqual(coverage.missing, []);
  assert.equal(coverage.covered.length, 32);
});

test("borough search summaries cover every borough with a best card", () => {
  const scored = scoreAll(NEIGHBOURHOODS, {}, query);
  const boroughs = boroughSummaries(scored);
  assert.equal(boroughs.length, 32);
  assert.ok(boroughs.every((borough) => borough.bestMatch.neighbourhood.id));
  assert.ok(boroughs.every((borough) => borough.scored.length >= 1));
  assert.ok(boroughs.every((borough) => borough.minSelectedRentGbp <= borough.maxSelectedRentGbp));
  assert.ok(boroughs.every((borough) => borough.topStrengths.length > 0));
});

test("borough boundary source targets official London LAD features", () => {
  assert.ok(BOROUGH_BOUNDARY_SOURCE_URL.includes("FeatureServer/0/query"));
  assert.ok(BOROUGH_BOUNDARY_SOURCE_URL.includes("LAD24CD"));
  assert.ok(BOROUGH_BOUNDARY_SOURCE_URL.includes("E09"));
});

test("launch neighbourhood footprints cover every modelled area", () => {
  for (const area of NEIGHBOURHOODS) {
    const polygon = polygonForNeighbourhood(area.id);
    assert.equal(polygon.type, "Polygon");
    const ring = polygon.coordinates[0];
    assert.ok(ring.length >= 8);
    assert.deepEqual(ring[0], ring[ring.length - 1]);
  }
});

test("selected rent basis can score rooms below one-bed averages", () => {
  const roomQuery = { ...query, rentBasis: "houseShareLowerEnd" };
  const oneBedQuery = { ...query, rentBasis: "oneBedFlat" };
  const room = scoreNeighbourhood(neighbourhood, 30, roomQuery);
  const oneBed = scoreNeighbourhood(neighbourhood, 30, oneBedQuery);
  assert.ok(selectedRentGbp(neighbourhood, "houseShareLowerEnd") < selectedRentGbp(neighbourhood, "oneBedFlat"));
  assert.ok(room.affordabilityScore >= oneBed.affordabilityScore);
});

test("rent model has a maintainable source list", () => {
  assert.ok(RENT_MARKET_SOURCES.length >= 3);
  assert.ok(RENT_MARKET_SOURCES.some((source) => source.includes("ONS")));
});

test("detail insights add query-aware strengths and tradeoffs", () => {
  const scored = scoreNeighbourhood(
    {
      ...neighbourhood,
      strengths: ["Existing strength"],
      tradeoffs: ["Existing tradeoff"],
      dataQuality: "sourceBacked",
    },
    42,
    {
      ...query,
      maxCommuteMinutes: 45,
      monthlyRentBudgetGbp: 1200,
      rentBasis: "oneBedFlat",
      lifestyleWeights: { greenSpace: 1 },
    },
  );

  const strengths = strengthInsights(scored, query);
  const tradeoffs = tradeoffInsights(scored, {
    ...query,
    maxCommuteMinutes: 45,
    monthlyRentBudgetGbp: 1200,
    lifestyleWeights: { greenSpace: 1 },
  });

  assert.ok(strengths.includes("Existing strength"));
  assert.ok(tradeoffs.includes("Existing tradeoff"));
  assert.ok(tradeoffs.some((item) => item.includes("over your current budget")));
  assert.ok(tradeoffs.some((item) => item.includes("Green space")));
});

test("API validation accepts only sane London coordinates and commute caps", () => {
  assert.equal(isLondonLatLng({ lat: 51.5, lng: -0.1 }), true);
  assert.equal(isLondonLatLng({ lat: 55, lng: -0.1 }), false);
  assert.equal(isLondonLatLng({ lat: "51.5", lng: -0.1 }), false);
  assert.equal(isCommuteMinuteCap(45), true);
  assert.equal(isCommuteMinuteCap(4), false);
  assert.equal(isCommuteMinuteCap(45.5), false);
});

test("fallback reachable parser rejects malformed isochrone shaping input", () => {
  const parsed = parseFallbackReachable([
    { centroid: { lat: 51.5, lng: -0.1 }, commuteMinutes: 20 },
  ]);
  assert.deepEqual(parsed, [
    { centroid: { lat: 51.5, lng: -0.1 }, commuteMinutes: 20 },
  ]);
  assert.equal(parseFallbackReachable([{ centroid: { lat: 10, lng: 10 }, commuteMinutes: 20 }]), null);
  assert.equal(parseFallbackReachable([{ centroid: { lat: 51.5, lng: -0.1 }, commuteMinutes: -1 }]), null);
  const oversized = Array.from({ length: MAX_FALLBACK_REACHABLE + 1 }, () => ({
    centroid: { lat: 51.5, lng: -0.1 },
    commuteMinutes: 20,
  }));
  assert.equal(parseFallbackReachable(oversized), null);
});

test("rate limiter blocks repeated requests per client and scope", () => {
  const scope = `test:${Date.now()}:${Math.random()}`;
  const headers = { get: (name) => (name === "x-forwarded-for" ? "203.0.113.10" : null) };
  const options = { scope, limit: 2, windowMs: 60_000 };

  assert.deepEqual(checkRateLimit(headers, options), { ok: true });
  assert.deepEqual(checkRateLimit(headers, options), { ok: true });
  const third = checkRateLimit(headers, options);
  assert.equal(third.ok, false);
  assert.ok(third.retryAfterSeconds > 0);

  const otherClientHeaders = { get: (name) => (name === "x-forwarded-for" ? "203.0.113.11" : null) };
  assert.deepEqual(checkRateLimit(otherClientHeaders, options), { ok: true });
});

test("rate limiter applies a global cap across rotated forwarding headers", () => {
  const scope = `test:global:${Date.now()}:${Math.random()}`;
  const options = { scope, limit: 50, globalLimit: 2, windowMs: 60_000 };
  const headersFor = (ip) => ({
    get: (name) => {
      if (name === "x-forwarded-for") return ip;
      if (name === "user-agent") return "node-test";
      return null;
    },
  });

  assert.deepEqual(checkRateLimit(headersFor("203.0.113.10"), options), { ok: true });
  assert.deepEqual(checkRateLimit(headersFor("203.0.113.11"), options), { ok: true });
  const rotated = checkRateLimit(headersFor("203.0.113.12"), options);
  assert.equal(rotated.ok, false);
  assert.ok(rotated.retryAfterSeconds > 0);
});

test("approximate isochrone returns a closed polygon around the destination", () => {
  const feature = approximateIsochrone(
    { lat: 51.5, lng: -0.1 },
    [{ centroid: { lat: 51.55, lng: -0.12 }, commuteMinutes: 25 }],
    45,
  );
  const ring = feature.geometry.coordinates[0];
  assert.equal(feature.geometry.type, "Polygon");
  assert.ok(ring.length > 10);
  assert.deepEqual(ring[0], ring[ring.length - 1]);
});

test("SEO inventory exposes every generated public page for sitemap discovery", () => {
  const routes = getIndexableRoutes();
  const paths = routes.map((route) => route.path);
  const topLevelRoutes = [
    "/",
    "/neighbourhoods",
    "/boroughs",
    "/commute",
    "/compare",
    "/couples",
    "/lifestyle",
    "/guides",
    "/london-rent-index",
    "/methodology",
    "/salary",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/guides/two-workplaces-one-room-budget",
    "/guides/room-vs-studio-monthly-cost",
    "/guides/first-london-flatshare-budget",
    "/commute/fewer-changes",
    "/planning",
    "/area-evidence",
    ...jiti("../lib/planning-tools.ts").PLANNING_TOOLS.map(({id})=>`/planning/${id}`),
    ...jiti("../lib/travel-lab.ts").TRAVEL_TOOLS.map(({id})=>`/travel/${id}`),
    ...jiti("../lib/area-evidence.ts").EVIDENCE_TOPICS.map(({id})=>`/area-evidence/${id}`),
  ];
  const expectedCount =
    topLevelRoutes.length +
    getAllNeighbourhoodSlugs().length +
    getAllBoroughSlugs().length +
    getAllCommuteSlugs().length +
    LIFESTYLE_PAGES.length +
    getIndexableCompareSlugs().length +
    GUIDES.length;

  assert.equal(routes.length, expectedCount);
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(topLevelRoutes.every((path) => paths.includes(path)));
  assert.ok(paths.includes("/methodology"));
  assert.ok(getIndexableCompareSlugs().every((slug) => paths.includes(`/compare/${slug}`)));
  assert.ok(
    getCompareStaticParams()
      .filter((slug) => !isIndexableCompareSlug(slug))
      .every((slug) => !paths.includes(`/compare/${slug}`)),
  );
  assert.ok(paths.every((path) => !path.startsWith("/commute/route/")));
  assert.ok(paths.every((path) => !path.startsWith("/rent-guide")));
  // Per-level salary pages were retired into the /salary table.
  assert.ok(paths.every((path) => !path.startsWith("/salary/")));
  assert.ok(GUIDES.every((guide) => paths.includes(`/guides/${guide.slug}`)));

  // Every entry must carry a real content-review date. Stamping the build
  // date on all of them — which this sitemap used to do — makes lastmod
  // meaningless, so guard against it regressing.
  const today = new Date().toISOString().split("T")[0];
  assert.ok(
    routes.every((route) => /^\d{4}-\d{2}-\d{2}$/.test(route.lastmod)),
    "every route needs an ISO lastmod",
  );
  assert.ok(
    new Set(routes.map((route) => route.lastmod)).size > 1,
    "lastmod must vary by cluster, not be one build-wide date",
  );
  assert.ok(
    !routes.every((route) => route.lastmod === today),
    "lastmod must not just be today's date for every route",
  );
  assert.ok(paths.every((path) => path === "/" || !path.endsWith("/")));
  assert.ok(paths.every((path) => absoluteUrl(path).startsWith(SITE_URL)));
  assert.ok(routes.every((route) => route.priority > 0 && route.priority <= 1));
});

test("monetisation providers are centralised and inactive slots stay hidden", () => {
  assert.ok(MONETISATION_PROVIDERS.length > 0);
  assert.ok(MONETISATION_PROVIDERS.every((provider) => !provider.active));
  assert.ok(
    MONETISATION_PROVIDERS.some(
      (provider) => provider.slots.includes("broadband") && !provider.active,
    ),
  );
  assert.deepEqual(activeProvidersForSlot("broadband"), []);
});

test("comparison hub exposes featured crawl paths that exist in static params", () => {
  const allComparisons = new Set(getCompareStaticParams());
  const indexable = getIndexableCompareSlugs();
  const featured = getFeaturedCompareSlugs();
  const sections = getCompareIndexSections();
  const sectionSlugs = sections.flatMap((section) => section.slugs);

  assert.ok(featured.length > 0);
  assert.ok(indexable.length > 0);
  assert.ok(indexable.length < getCompareStaticParams().length);
  assert.ok(sections.length > 0);
  assert.deepEqual(indexable, sectionSlugs);
  assert.ok(featured.every((slug) => allComparisons.has(slug)));
  assert.ok(featured.every((slug) => isIndexableCompareSlug(slug)));
  assert.ok(
    sections.every((section) =>
      section.slugs.every((slug) => allComparisons.has(slug)),
    ),
  );
});

test("robots.txt allows public pages and advertises the sitemap", () => {
  const robots = fs.readFileSync(path.join(root, "public", "robots.txt"), "utf8");

  assert.match(robots, /User-agent:\s*\*/);
  assert.match(robots, /Allow:\s*\//);
  assert.match(robots, /Disallow:\s*\/api\//);
  assert.match(robots, new RegExp(`Sitemap:\\s*${SITE_URL.replace(/\./g, "\\.")}/sitemap\\.xml`));
});

test("sampled London isochrone never emits invalid polygon coordinates", () => {
  const destination = DESTINATIONS_BY_ID.marylebone.centroid;
  const minutesPerKm = 60 / LONDON_TRANSIT_KMH;
  const reachable = [
    ...londonSampleGrid().map((centroid) => ({
      centroid,
      commuteMinutes: Math.max(
        10,
        Math.round(distanceKm(centroid, destination) * minutesPerKm),
      ),
    })),
    ...NEIGHBOURHOODS.map((neighbourhood) => ({
      centroid: neighbourhood.centroid,
      commuteMinutes: Math.max(
        10,
        Math.round(distanceKm(neighbourhood.centroid, destination) * minutesPerKm),
      ),
    })),
  ];

  const feature = approximateIsochrone(destination, reachable, 90);
  const ring = feature.geometry.coordinates[0];

  assert.ok(ring.length > 100);
  assert.deepEqual(ring[0], ring[ring.length - 1]);
  assert.ok(
    ring.every(
      ([lng, lat]) =>
        Number.isFinite(lng) &&
        Number.isFinite(lat) &&
        lng >= -0.6 &&
        lng <= 0.4 &&
        lat >= 51.25 &&
        lat <= 51.75,
    ),
  );
});

test("council tax data covers every borough and derives bands correctly", () => {
  // Every borough the site has a page for must have a figure, or the page
  // silently drops its council tax section.
  for (const borough of LONDON_BOROUGHS) {
    assert.ok(
      typeof BAND_D_BY_BOROUGH[borough] === "number",
      `missing council tax for ${borough}`,
    );
  }
  assert.equal(Object.keys(BAND_D_BY_BOROUGH).length, LONDON_BOROUGHS.length);

  // Sanity-check the range. These are real published figures, so a value
  // outside this window means a transcription error rather than a rate change.
  for (const [borough, bandD] of Object.entries(BAND_D_BY_BOROUGH)) {
    assert.ok(
      bandD > 900 && bandD < 3200,
      `${borough} Band D of ${bandD} is outside the plausible London range`,
    );
  }

  const ranked = boroughsByBandD();
  assert.equal(ranked.length, LONDON_BOROUGHS.length);
  assert.equal(ranked[0].borough, "Wandsworth");
  assert.equal(ranked[ranked.length - 1].borough, "Kingston upon Thames");
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i].bandDGbp >= ranked[i - 1].bandDGbp);
  }

  // Statutory ratios: Band D is the reference, A is 6/9 of it and H is 18/9.
  const bands = bandAmounts(1800);
  assert.equal(bands.length, 8);
  assert.equal(bands.find((b) => b.band === "D").annualGbp, 1800);
  assert.equal(bands.find((b) => b.band === "A").annualGbp, Math.round(1800 * (6 / 9)));
  assert.equal(bands.find((b) => b.band === "H").annualGbp, Math.round(1800 * (18 / 9)));
  for (let i = 1; i < bands.length; i++) {
    assert.ok(bands[i].annualGbp > bands[i - 1].annualGbp);
  }

  // The GLA precept is part of every total, so the borough element must be
  // a positive remainder rather than the whole bill.
  const camden = councilTaxForBorough("Camden");
  assert.ok(camden.boroughElementGbp > 0);
  assert.ok(camden.boroughElementGbp < camden.bandDGbp);
  assert.equal(camden.totalRanked, LONDON_BOROUGHS.length);
  assert.equal(councilTaxForBorough("Nowhere"), null);
});

test("take-home model handles the personal allowance taper and 45% band", () => {
  // Below the taper, the allowance is untouched.
  assert.equal(ukTakeHomeMonthly(50000), 3293);

  // Across the taper band the effective marginal rate is roughly 60%, so an
  // extra £20k of gross adds far less than the 40% band alone would imply.
  const at100k = ukTakeHomeMonthly(100000);
  const at120k = ukTakeHomeMonthly(120000);
  const marginalNet = ((at120k - at100k) * 12) / 20000;
  assert.ok(
    marginalNet > 0.35 && marginalNet < 0.42,
    `taper marginal net rate of ${marginalNet} should sit near 0.38`,
  );

  // Take-home must rise monotonically across every published salary level.
  for (let i = 1; i < SALARY_LEVELS.length; i++) {
    assert.ok(
      ukTakeHomeMonthly(SALARY_LEVELS[i]) >
        ukTakeHomeMonthly(SALARY_LEVELS[i - 1]),
      `take-home fell between ${SALARY_LEVELS[i - 1]} and ${SALARY_LEVELS[i]}`,
    );
  }
});

test("guides are substantial, uniquely slugged and internally consistent", () => {
  const slugs = GUIDES.map((g) => g.slug);
  assert.equal(new Set(slugs).size, slugs.length, "guide slugs must be unique");

  const guideSlugSet = new Set(slugs);
  for (const guide of GUIDES) {
    // A thin guide is exactly what got the site flagged before. Hold a floor.
    const words = [
      ...guide.intro,
      ...guide.sections.flatMap((s) => [
        s.heading,
        ...s.paragraphs,
        ...(s.list ? s.list.items : []),
        s.callout ?? "",
      ]),
      ...guide.faqs.flatMap((f) => [f.question, f.answer]),
    ]
      .join(" ")
      .split(/\s+/)
      .filter(Boolean).length;

    assert.ok(
      words >= 800,
      `${guide.slug} has only ${words} words; guides must be substantial`,
    );
    assert.ok(guide.sections.length >= 4, `${guide.slug} needs more sections`);
    assert.ok(guide.faqs.length >= 3, `${guide.slug} needs more FAQs`);
    assert.ok(guide.metaTitle.length <= 65, `${guide.slug} title too long`);
    assert.ok(
      guide.metaDescription.length >= 70 &&
        guide.metaDescription.length <= 160,
      `${guide.slug} description length ${guide.metaDescription.length}`,
    );
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(guide.updated));

    // Internal links must point somewhere real.
    for (const link of guide.related) {
      if (link.href.startsWith("/guides/")) {
        assert.ok(
          guideSlugSet.has(link.href.replace("/guides/", "")),
          `${guide.slug} links to missing guide ${link.href}`,
        );
      }
    }
  }
});

test("London couples shortlist keeps only up to three picks within both hard limits", () => {
  const { shortlistWithinLimits } = jiti("../lib/couples-shortlist.ts");
  const candidate = (id, commuteA, commuteB, selectedRentGbp, isExcluded = false) => ({
    neighbourhood: { id }, commuteA, commuteB, selectedRentGbp, isExcluded,
  });
  const ranked = [
    candidate("over-rent", 20, 20, 951),
    candidate("over-person-b", 15, 36, 875),
    candidate("over-person-a", 36, 15, 875),
    candidate("no-commute", null, 20, 800),
    candidate("no-rent", 20, 20, 0),
    candidate("excluded", 20, 20, 875, true),
    candidate("a", 35, 35, 950),
    candidate("b", 25, 20, 900),
    candidate("c", 15, 30, 800),
    candidate("d", 15, 15, 825),
  ];
  assert.deepEqual(shortlistWithinLimits(ranked, 35, 35, 950), ["a", "b", "c"]);
  assert.deepEqual(shortlistWithinLimits(ranked, 35, 35, null), []);
  assert.deepEqual(shortlistWithinLimits(ranked, 35, 35, 0), []);
  assert.deepEqual(shortlistWithinLimits(ranked, 10, 10, 950), []);
});

test("London shortlist URL shares only public area slugs plus the rent category", () => {
  const { couplesShortlistPath, readCouplesShortlist } = jiti("../lib/couples-shortlist.ts");
  const areas = new Set(["wood-green", "kilburn", "camden"]);
  const path = couplesShortlistPath(["wood-green", "kilburn"], "houseShareLowerEnd");
  const url = new URL(path, "https://example.com");
  assert.equal(url.pathname, "/couples/shortlist");
  assert.deepEqual(Array.from(url.searchParams.keys()), ["areas", "rent"]);
  assert.deepEqual(readCouplesShortlist(url.searchParams.get("areas"), url.searchParams.get("rent"), areas), {
    areaIds: ["wood-green", "kilburn"], rentBasis: "houseShareLowerEnd",
  });
  for (const malformed of [undefined, "", "kilburn,kilburn", ["kilburn"], "__proto__", "kilburn,missing", "a".repeat(211)]) {
    assert.equal(readCouplesShortlist(malformed, "houseShareLowerEnd", areas), null);
  }
  assert.equal(readCouplesShortlist("kilburn", "private-budget", areas), null);
});

test("two London workplaces, £950 per room and 35 minutes yields an honest shortlist", async () => {
  const { getStaticRoutingProvider } = jiti("../lib/commute.ts");
  const { shortlistWithinLimits } = jiti("../lib/couples-shortlist.ts");
  const origins = NEIGHBOURHOODS.map((area) => ({ id: area.id, centroid: area.centroid }));
  const provider = getStaticRoutingProvider();
  const [commuteA, commuteB] = await Promise.all(
    ["canary-wharf", "kings-cross"].map((id) =>
      provider.commuteMatrixFrom(origins, DESTINATIONS_BY_ID[id].centroid),
    ),
  );
  const rentBasis = "houseShareLowerEnd";
  const ranked = rankCouplesNeighbourhoods(NEIGHBOURHOODS, {
    commuteA,
    commuteB,
    maxCommuteA: 35,
    maxCommuteB: 35,
    monthlyRentBudgetGbp: 950,
    rentBasis,
    sharedQuery: { ...query, monthlyRentBudgetGbp: 950, rentBasis },
  });
  const ids = shortlistWithinLimits(ranked, 35, 35, 950);
  assert.equal(ids.length, 3);
  for (const id of ids) {
    assert.ok(commuteA[id] <= 35);
    assert.ok(commuteB[id] <= 35);
    assert.ok(selectedRentGbp(NEIGHBOURHOODS.find((area) => area.id === id), rentBasis) <= 950);
  }
});

test("the all-in calculator never double counts bundled bills", () => {
  const { totalMonthlyCost, FIRST_SHARE_EXAMPLES } = jiti("../lib/london-scenario.ts");
  assert.equal(totalMonthlyCost({rent: 950, extraBills: 120, commute: 155, billsIncluded: true}), 1105);
  assert.equal(totalMonthlyCost({rent: 1325, extraBills: 210, commute: 110, billsIncluded: false}), 1645);
  assert.equal(totalMonthlyCost({rent: 950.12, extraBills: NaN, commute: -5, billsIncluded: false}), 950.12);
  assert.deepEqual(FIRST_SHARE_EXAMPLES.map(totalMonthlyCost), [990, 1155, 1120]);
});

test("one-filter suggestion improves the shortlist without changing the other limits", () => {
  const { couplesLimitReasons, suggestOneCouplesRelaxation } = jiti("../lib/couples-shortlist.ts");
  const make = (id, commuteA, commuteB, selectedRentGbp) => ({
    neighbourhood: { id }, commuteA, commuteB, selectedRentGbp, isExcluded: false,
  });
  const valid = make("valid", 25, 25, 900);
  const onlyA = make("a", 40, 35, 900);
  const onlyA2 = make("a2", 40, 30, 850);
  const onlyRent = make("rent", 35, 35, 1000);
  const two = make("both", 40, 40, 1050);
  assert.deepEqual(suggestOneCouplesRelaxation([valid, onlyA, onlyA2, onlyRent, two], 35, 35, 950), { field: "a", value: 40, extra: 2 });
  assert.deepEqual(couplesLimitReasons(two, 35, 35, 950), ["Person A is 5 min over", "Person B is 5 min over", "Estimated rent is over budget"]);
  assert.equal(suggestOneCouplesRelaxation([valid, two], 35, 35, 950), null);
});

test("published Marylebone and Bank example does not fill the shortlist with weaker matches", async () => {
  const { londonExampleShortlist, rentEvidenceFor, lowChangeOptions } = jiti("../lib/london-roadmap.ts");
  const shortlist = await londonExampleShortlist();
  assert.ok(shortlist.length > 0 && shortlist.length <= 3);
  for (const row of shortlist) {
    assert.ok(row.a.minutes <= 35 && row.b.minutes <= 35 && row.rent <= 950);
    assert.ok(rentEvidenceFor(row.area.id, "houseShareLowerEnd").checked.match(/^\d{4}-\d{2}-\d{2}$/));
  }
  const routes = lowChangeOptions("canary-wharf");
  assert.deepEqual(routes.map((route) => route.changes), [0, 1]);
  assert.ok(routes.every((route) => route.sources.every((source) => source.url.startsWith("https://tfl.gov.uk/"))));
});

test("optional analytics metrics accept no personal inputs", () => {
  const { scrubProperties } = jiti("../lib/analytics.ts");
  assert.deepEqual(scrubProperties({
    city: "london", surface: "room_studio", result_count: 3,
    value: 950, budget: 950, salary: 30000, workplace: "Private office", postcode: "AB1 2CD", email: "not-used@example.test",
  }), { city: "london", surface: "room_studio", result_count: 3 });
});
