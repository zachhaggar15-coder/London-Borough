import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  boroughSlug,
  commutePairSlugFor,
  comparisonSlugFor,
  getComparePageData,
  getCommutePairPageData,
  getIndexableCompareSlugs,
  getNeighbourhoodPageData,
  isIndexableCompareSlug,
  relatedComparisons,
  SITE_URL,
} from "@/lib/seo-data";
import { gbp } from "@/lib/affordability";
import { rentEvidenceFor, VERIFIED_LINE_CHECK_DATE, VERIFIED_LINE_OPTIONS } from "@/lib/london-roadmap";
import { selectedRentGbp } from "@/lib/rent";
import { LIFESTYLE_LABELS } from "@/lib/types";
import {
  RENT_MARKET_REVIEW_AS_OF,
  RENT_MARKET_SOURCE_DETAILS,
  RENT_MARKET_SOURCES,
} from "@/lib/data/rent-market";
import { CONTENT_YEAR } from "@/lib/site-config";
import { zonesOf } from "@/lib/centrality";
import CommercialOffer from "@/components/CommercialOffer";
import { REVIEWED_SHORTLIST_ENABLED } from "@/lib/commercial";
import { COMMUTE_MODEL_REVIEW_AS_OF } from "@/lib/commute-details";
import { COMPARE_EDITORIAL } from "@/lib/data/editorial/compare";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return getIndexableCompareSlugs().map((slug) => ({ slug }));
}

// Curated pairs are prerendered; any other slug is resolved on demand so that
// a non-canonical ordering (e.g. `streatham-vs-walthamstow` when the canonical
// page is `walthamstow-vs-streatham`) 308-redirects to the canonical URL
// instead of 404ing. Non-curated pairs of two real areas 308 to the compare
// index: many were indexed and earning clicks before the cluster was cut, so
// a visitor arriving from an old search result lands on the curated list
// rather than a dead end.
export const dynamicParams = true;

/** Resolve a slug to its canonical curated form, or null if it isn't one. */
function canonicalCompareSlug(slug: string): string | null {
  const data = getComparePageData(slug);
  if (!data) return null;
  const canonical = comparisonSlugFor(data.a.id, data.b.id);
  // Only the curated set exists. The other ~4,400 generated pairs used to
  // render with noindex, which still left them crawlable by anyone
  // reviewing the site; they now redirect to the compare index.
  return isIndexableCompareSlug(canonical) ? canonical : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = getComparePageData(slug);
  if (!data) return {};

  const { a, b } = data;
  // Point canonical/OG at the canonical URL even when reached via a reversed slug.
  const canonicalSlug = canonicalCompareSlug(slug) ?? slug;
  const isIndexable = isIndexableCompareSlug(canonicalSlug);
  const flatsharePair = [a.id, b.id].includes("elephant-castle") && [a.id, b.id].includes("bermondsey");
  const title = flatsharePair
    ? "Elephant & Castle vs Bermondsey for flatsharers: rent and commute"
    : `${a.name} vs ${b.name} (${CONTENT_YEAR}): rent, transport & lifestyle`;
  const description = flatsharePair
    ? "Compare modelled room rent, the Bakerloo and Northern connections at Elephant & Castle, and Bermondsey’s Jubilee line for your real flatshare commute."
    : `${a.name} vs ${b.name} (${CONTENT_YEAR}): one-bed rents £${a.rent.oneBedMedianGbp.toLocaleString()} vs £${b.rent.oneBedMedianGbp.toLocaleString()}/mo, plus transport, green space, nightlife and safety compared — and who each area suits.`;

  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/compare/${canonicalSlug}` },
    robots: isIndexable
      ? { index: true, follow: true }
      : {
          index: false,
          follow: true,
          googleBot: { index: false, follow: true },
        },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/compare/${canonicalSlug}`,
      type: "article",
    },
  };
}

function ScoreBar({ value, max = 10 }: { value: number; max?: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-500 rounded-full"
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
      <span className="text-sm font-medium tabular-nums w-6 text-right">
        {value}
      </span>
    </div>
  );
}

function Winner({ isWinner }: { isWinner: boolean }) {
  if (!isWinner) return null;
  return (
    <span className="ml-2 text-xs bg-emerald-600/30 text-emerald-400 px-2 py-0.5 rounded-full">
      winner
    </span>
  );
}

function primaryBoroughName(borough: string): string {
  return borough.split("/")[0].trim();
}

export default async function ComparePage({ params }: Props) {
  const { slug } = await params;
  const data = getComparePageData(slug);
  if (!data) notFound();

  // Canonicalise ordering: a non-curated pair 308s to the compare index; a
  // reversed ordering of a curated pair 308-redirects to the canonical URL.
  const canonicalSlug = canonicalCompareSlug(slug);
  if (!canonicalSlug) permanentRedirect("/compare");
  if (canonicalSlug !== slug) permanentRedirect(`/compare/${canonicalSlug}`);

  const {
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
  } = data;

  // Journey time between the two areas, folded in from the retired
  // /commute/route cluster.
  const pairTravel = getCommutePairPageData(commutePairSlugFor(a.id, b.id));

  const related = relatedComparisons(a.id, 4, { indexableOnly: true })
    .filter((s) => s !== slug)
    .slice(0, 4);
  const relatedData = related
    .map((s) => getComparePageData(s))
    .filter(Boolean);
  const exploreAreas = relatedData
    .map((item) => (item!.a.id === a.id ? item!.b : item!.a))
    .filter((n, i, arr) => arr.findIndex((x) => x.id === n.id) === i);
  const aBorough = primaryBoroughName(a.borough);
  const bBorough = primaryBoroughName(b.borough);
  const rentSummary =
    rentDiff === 0
      ? `${a.name} and ${b.name} have similar average 1-bed rents.`
      : rentDiff > 0
      ? `${a.name} is cheaper by about £${Math.abs(rentDiff).toLocaleString()} per month.`
      : `${b.name} is cheaper by about £${Math.abs(rentDiff).toLocaleString()} per month.`;
  const winnerName = (winner: string | null): string | null =>
    winner === a.id ? a.name : winner === b.id ? b.name : null;
  const lifestyleArea = winnerName(lifestyleWinner);
  const transportWinner = winnerName(connectivityWinner);
  const greenSpaceWinner = winnerName(greenWinner);
  const nightlifeArea = winnerName(nightlifeWinner);
  const safetyArea = winnerName(safetyWinner);

  // ── Data-driven copy (unique per pair, no fabricated numbers) ──────
  const rentGap = Math.abs(rentDiff);
  const cheaperN = rentWinner === b.id ? b : a;
  const dearerN = rentWinner === b.id ? a : b;

  const zoneLabel = (n: typeof a): string =>
    zonesOf(n).length > 1
      ? `Zones ${zonesOf(n).join(" & ")}`
      : `Zone ${zonesOf(n)[0]}`;

  const linesFor = (n: typeof a): string[] => [
    ...new Set(n.mainStations.flatMap((s) => s.lines)),
  ];
  const stationsFor = (n: typeof a): string[] =>
    n.mainStations.map((s) => s.name);
  const listWords = (items: string[]): string =>
    items.length <= 1
      ? items.join("")
      : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

  // Dimension where each area most out-scores the other → "who suits" copy.
  // Transport, green space and nightlife are left out: the winner sentence
  // already names them, and repeating one read as "Richmond scores higher for
  // nightlife … Richmond is stronger on nightlife".
  const CONTRAST_DIMS: [keyof typeof LIFESTYLE_LABELS, string][] = [
    ["safety", "safety"],
    ["foodScene", "food"],
    ["youngProfessionalDensity", "its share of young professionals"],
    ["cafeDensity", "cafés"],
    ["walkability", "walkability"],
  ];
  const edgeFor = (
    x: typeof a,
    y: typeof a,
    dims: [keyof typeof LIFESTYLE_LABELS, string][],
  ): string | null => {
    let best: string | null = null;
    let bestGap = 0;
    for (const [dim, label] of dims) {
      const gap = x.lifestyle[dim] - y.lifestyle[dim];
      if (gap > bestGap) {
        bestGap = gap;
        best = label;
      }
    }
    return best;
  };
  const aEdge = edgeFor(a, b, CONTRAST_DIMS);
  const bEdge = edgeFor(b, a, CONTRAST_DIMS);
  // The "should I live in…" answer sums the pair up, so it can draw on
  // every dimension — but only one the area actually leads on.
  const PICK_DIMS: [keyof typeof LIFESTYLE_LABELS, string][] = [
    ["connectivity", "faster transport"],
    ["nightlife", "nightlife"],
    ["greenSpace", "green space"],
    ["safety", "a safer, quieter feel"],
    ["foodScene", "the food scene"],
    ["youngProfessionalDensity", "a young professional crowd"],
  ];
  const aPick = edgeFor(a, b, PICK_DIMS);
  const bPick = edgeFor(b, a, PICK_DIMS);
  const pickSentence =
    aPick && bPick
      ? ` Pick ${a.name} for ${aPick}, or ${b.name} for ${bPick}.`
      : aPick || bPick
        ? ` Pick ${aPick ? a.name : b.name} for ${aPick ?? bPick}.`
        : "";
  const edgeSentence =
    aEdge && bEdge
      ? ` Beyond that, ${a.name} edges ahead on ${aEdge} and ${b.name} on ${bEdge}.`
      : aEdge || bEdge
        ? ` Beyond that, ${aEdge ? a.name : b.name} edges ahead on ${aEdge ?? bEdge}.`
        : "";

  // Winner sentence — groups metrics by who wins them (or ties), so one
  // area leading several reads "Richmond scores higher for transport and
  // nightlife" rather than naming it three times.
  const metricWinners: [string, string | null][] = [
    ["transport", transportWinner],
    ["green space", greenSpaceWinner],
    ["nightlife", nightlifeArea],
  ];
  const metricGroups = new Map<string | null, string[]>();
  for (const [metric, winner] of metricWinners) {
    metricGroups.set(winner, [...(metricGroups.get(winner) ?? []), metric]);
  }
  const metricClauses = [...metricGroups].map(([winner, metrics]) =>
    winner
      ? `${winner} scores higher for ${listWords(metrics)}`
      : `the two are level on ${listWords(metrics)}`,
  );
  const joinedClauses =
    metricClauses.length <= 1
      ? metricClauses.join("")
      : `${metricClauses.slice(0, -1).join(", ")}, and ${metricClauses[metricClauses.length - 1]}`;
  const winnerSentence = `${joinedClauses.charAt(0).toUpperCase()}${joinedClauses.slice(1)}.`;

  // Unique intro — structure varies by whether rents diverge.
  const introParagraph =
    rentGap >= 100
      ? `Choosing between ${a.name} and ${b.name} usually comes down to rent versus lifestyle. ${cheaperN.name} is the cheaper of the two, with a one-bed averaging about £${rentGap.toLocaleString()}/month less. ${winnerSentence}${edgeSentence} In short, ${overallRecommendation}`
      : rentGap === 0
        ? `${a.name} and ${b.name} cost the same on our figures — about £${a.rent.oneBedMedianGbp.toLocaleString()}/month for a one-bed — so the choice is really about character. ${winnerSentence}${edgeSentence} ${overallRecommendation}`
        : `${a.name} and ${b.name} sit at almost the same price — within £${rentGap.toLocaleString()}/month on a one-bed — so the choice is really about character. ${winnerSentence}${edgeSentence} ${overallRecommendation}`;

  // Largest lifestyle gap → dynamic "which is better for X" question.
  const QUESTION_DIMS: [keyof typeof LIFESTYLE_LABELS, string][] = [
    ["connectivity", "transport"],
    ["nightlife", "nightlife"],
    ["greenSpace", "green space"],
    ["safety", "safety"],
  ];
  let bestDim = QUESTION_DIMS[0];
  let bestDimGap = -1;
  for (const dim of QUESTION_DIMS) {
    const gap = Math.abs(a.lifestyle[dim[0]] - b.lifestyle[dim[0]]);
    if (gap > bestDimGap) {
      bestDimGap = gap;
      bestDim = dim;
    }
  }
  const dimKey = bestDim[0];
  const dimLabel = bestDim[1];
  const dimWinner = a.lifestyle[dimKey] >= b.lifestyle[dimKey] ? a : b;
  const dimLoser = a.lifestyle[dimKey] >= b.lifestyle[dimKey] ? b : a;

  // Single source of truth for FAQ — visible copy and JSON-LD stay in sync.
  const faqItems: { question: string; answer: string }[] = [
    {
      question: `Is ${a.name} or ${b.name} cheaper to rent?`,
      answer:
        rentDiff === 0
          ? `${a.name} and ${b.name} have near-identical average rents — about £${a.rent.oneBedMedianGbp.toLocaleString()}/month for a one-bed flat in both.`
          : `${cheaperN.name} is cheaper. A one-bed flat averages £${cheaperN.rent.oneBedMedianGbp.toLocaleString()}/month in ${cheaperN.name} versus £${dearerN.rent.oneBedMedianGbp.toLocaleString()}/month in ${dearerN.name} — a difference of about £${rentGap.toLocaleString()}/month.`,
    },
    {
      question: `Which is better for ${dimLabel}, ${a.name} or ${b.name}?`,
      answer:
        a.lifestyle[dimKey] === b.lifestyle[dimKey]
          ? `${a.name} and ${b.name} score the same for ${dimLabel} (${a.lifestyle[dimKey]}/10 each in the area model).`
          : `${dimWinner.name} scores higher for ${dimLabel} — ${dimWinner.lifestyle[dimKey]}/10 versus ${dimLoser.lifestyle[dimKey]}/10 for ${dimLoser.name} in the area model.`,
    },
    {
      question: `Should I live in ${a.name} or ${b.name}?`,
      answer: `${overallRecommendation}${pickSentence}`,
    },
  ];

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Compare neighbourhoods",
        item: `${SITE_URL}/compare`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${a.name} vs ${b.name}`,
        item: `${SITE_URL}/compare/${slug}`,
      },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <div className="min-h-screen bg-slate-950 text-slate-100">
        <nav className="border-b border-slate-800 px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-5xl min-w-0 flex-wrap items-center gap-2 text-sm text-slate-400">
            <Link href="/" className="hover:text-white transition-colors">
              Where in London
            </Link>
            <span>/</span>
            <Link href="/compare" className="hover:text-white transition-colors">
              Compare
            </Link>
            <span>/</span>
            <span className="min-w-0 break-words text-slate-200">
              {a.name} vs {b.name}
            </span>
          </div>
        </nav>

        <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
          {/* Header */}
          <header className="mb-10">
            <h1 className="break-words text-3xl font-bold tracking-tight mb-4 sm:text-4xl">
              {a.name} vs {b.name}
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl">{introParagraph}</p>
          </header>

          <RoomAndCommuteDecision a={a} b={b} />

          {(COMPARE_EDITORIAL[slug] ?? []).length > 0 && (
            <section className="mb-10 max-w-3xl">
              <h2 className="text-xl font-semibold mb-3">
                Choosing between {a.name} and {b.name}
              </h2>
              <div className="space-y-4">
                {COMPARE_EDITORIAL[slug].map((paragraph) => (
                  <p key={paragraph} className="leading-relaxed text-slate-300">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          )}

          {/* Living in A and B — prominent links into the full area guides */}
          <section className="grid sm:grid-cols-2 gap-4 mb-10">
            {[
              { neighbourhood: a, borough: aBorough },
              { neighbourhood: b, borough: bBorough },
            ].map(({ neighbourhood, borough }) => (
              <Link
                key={neighbourhood.id}
                href={`/neighbourhoods/${neighbourhood.id}`}
                className="block rounded-lg bg-slate-900 border border-slate-800 p-5 hover:border-emerald-700/60 transition-colors"
              >
                <p className="text-xs text-slate-400 mb-2">
                  {borough} · Zone{zonesOf(neighbourhood).length > 1 ? "s" : ""}{" "}
                  {zonesOf(neighbourhood).join("/")}
                </p>
                <p className="font-semibold text-emerald-400">
                  Living in {neighbourhood.name} — full area guide
                </p>
                <p className="text-sm text-slate-300 mt-2">
                  {neighbourhood.summary}
                </p>
              </Link>
            ))}
          </section>

          {/* Recommendation callout */}
          <section className="mb-10 rounded-lg border border-emerald-700/40 bg-emerald-950/30 p-5">
            <p className="text-sm text-emerald-400 font-medium mb-1">
              Quick verdict
            </p>
            <p className="text-white mb-4">{overallRecommendation}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["Rent", rentSummary],
                [
                  "Transport",
                  transportWinner
                    ? `${transportWinner} has the stronger transport score.`
                    : `Both areas have the same transport score.`,
                ],
                [
                  "Lifestyle",
                  lifestyleArea
                    ? `${lifestyleArea} has the stronger overall lifestyle profile.`
                    : `Both areas have the same overall lifestyle score.`,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg bg-slate-950/50 border border-emerald-700/20 p-3"
                >
                  <p className="text-xs text-emerald-300 mb-1">{label}</p>
                  <p className="text-sm text-slate-200">{value}</p>
                </div>
              ))}
            </div>
          </section>

          {REVIEWED_SHORTLIST_ENABLED && (
            <CommercialOffer surface="comparison" areas={[a.id, b.id]} />
          )}

          {/* Rent comparison */}
          <section className="mb-10">
            <h2 className="text-xl font-semibold mb-4">Rent comparison</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {[a, b].map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-5 ${
                    rentWinner !== null && n.id === rentWinner
                      ? "border-emerald-700/60 bg-emerald-950/20"
                      : "border-slate-800 bg-slate-900"
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold">
                      <Link
                        href={`/neighbourhoods/${n.id}`}
                        className="hover:text-emerald-300 transition-colors"
                      >
                        {n.name}
                      </Link>
                      <Winner isWinner={rentWinner !== null && n.id === rentWinner} />
                    </h3>
                    <Link
                      href={`/boroughs/${boroughSlug(
                        primaryBoroughName(n.borough),
                      )}`}
                      className="text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      {n.borough}
                    </Link>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">1-bed flat</span>
                      <span className="font-medium">
                        £{n.rent.oneBedMedianGbp.toLocaleString()}/mo
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">2-bed flat</span>
                      <span className="font-medium">
                        £{n.rent.twoBedMedianGbp.toLocaleString()}/mo
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Zone(s)</span>
                      <span>{zonesOf(n).join(", ")}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {rentDiff !== 0 && (
              <p className="mt-3 text-sm text-slate-400">
                {rentDiff > 0 ? b.name : a.name} is{" "}
                <strong className="text-white">
                  £{Math.abs(rentDiff).toLocaleString()}/month cheaper
                </strong>{" "}
                on a 1-bed flat.
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Rent data as of{" "}
              <time dateTime={RENT_MARKET_REVIEW_AS_OF}>
                {RENT_MARKET_REVIEW_AS_OF}
              </time>
              , sourced from {RENT_MARKET_SOURCES[1]}.{" "}
              <Link
                href="/methodology"
                className="text-slate-400 hover:text-white underline transition-colors"
              >
                Methodology
              </Link>
              .
            </p>
          </section>

          {/* How they compare on transport */}
          <section className="mb-10">
            <h2 className="text-xl font-semibold mb-4">
              How they compare on transport
            </h2>
            <p className="text-slate-300">
              {a.name} sits in {zoneLabel(a)} and is served by{" "}
              {listWords(stationsFor(a))}
              {linesFor(a).length > 0
                ? `, giving access to the ${listWords(linesFor(a))} ${
                    linesFor(a).length > 1 ? "lines" : "line"
                  }`
                : ""}
              . {b.name} sits in {zoneLabel(b)} and is served by{" "}
              {listWords(stationsFor(b))}
              {linesFor(b).length > 0
                ? `, giving access to the ${listWords(linesFor(b))} ${
                    linesFor(b).length > 1 ? "lines" : "line"
                  }`
                : ""}
              .{" "}
              {a.lifestyle.connectivity === b.lifestyle.connectivity
                ? `Both score ${a.lifestyle.connectivity}/10 for overall connectivity in the area model.`
                : `${transportWinner} has the higher overall connectivity score of the two (${Math.max(
                    a.lifestyle.connectivity,
                    b.lifestyle.connectivity,
                  )}/10 vs ${Math.min(
                    a.lifestyle.connectivity,
                    b.lifestyle.connectivity,
                  )}/10).`}
            </p>

            {/* Travelling between the two — merged in from the retired
                /commute/route pages so this stays the single page for the
                pair rather than a near-duplicate of one. */}
            {pairTravel && (
              <div className="mt-5 rounded-lg border border-slate-800 bg-slate-900 p-5">
                <h3 className="mb-2 font-semibold text-white">
                  Getting between {a.name} and {b.name}
                </h3>
                <p className="text-slate-300">
                  The two are about {pairTravel.distanceKm.toFixed(1)} km apart,
                  roughly{" "}
                  <strong className="text-white">
                    {pairTravel.minutes} minutes
                  </strong>{" "}
                  by public transport.{" "}
                  {pairTravel.sharedLines.length > 0
                    ? `They share the ${listWords(pairTravel.sharedLines)} ${
                        pairTravel.sharedLines.length > 1 ? "lines" : "line"
                      }, so you can usually make the trip without changing.`
                    : `They are not on a shared line, so the quickest route usually involves at least one change.`}{" "}
                  Worth knowing if you are choosing between them but have ties —
                  a partner, friends, a gym — anchored in the other.
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Straight-line estimate at an average transit speed; real
                  journeys with interchanges may take longer. Estimate method
                  reviewed <time dateTime={COMMUTE_MODEL_REVIEW_AS_OF}>{COMMUTE_MODEL_REVIEW_AS_OF}</time>.{" "}
                  <a
                    href="https://tfl.gov.uk/plan-a-journey/"
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-sky-300 underline underline-offset-2 hover:text-sky-100"
                  >
                    Check the current route with TfL
                  </a>
                  .
                </p>
              </div>
            )}
          </section>

          {/* Borough guide links */}
          <section className="flex flex-wrap gap-3 mb-10">
            {[...new Set([aBorough, bBorough])].map((borough) => (
              <Link
                key={borough}
                href={`/boroughs/${boroughSlug(borough)}`}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:text-white transition-colors"
              >
                {borough} borough guide
              </Link>
            ))}
          </section>

          {/* Lifestyle comparison */}
          <section className="mb-10">
            <h2 className="text-xl font-semibold mb-6">
              Lifestyle comparison
            </h2>
            <div className="space-y-4">
              {(
                Object.entries(LIFESTYLE_LABELS) as [
                  keyof typeof LIFESTYLE_LABELS,
                  string,
                ][]
              ).map(([key, label]) => {
                const aVal = a.lifestyle[key];
                const bVal = b.lifestyle[key];
                const aWins = aVal > bVal;
                const bWins = bVal > aVal;
                return (
                  <div key={key} className="rounded-lg bg-slate-900 border border-slate-800 p-4">
                    <p className="text-sm text-slate-400 mb-3">{label}</p>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm font-medium">
                            {a.name}
                            {aWins && (
                              <span className="ml-2 text-xs text-emerald-400">
                                ↑
                              </span>
                            )}
                          </span>
                        </div>
                        <ScoreBar value={aVal} />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm font-medium">
                            {b.name}
                            {bWins && (
                              <span className="ml-2 text-xs text-emerald-400">
                                ↑
                              </span>
                            )}
                          </span>
                        </div>
                        <ScoreBar value={bVal} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="mb-10 rounded-lg bg-slate-900 border border-slate-800 p-5">
            <h2 className="text-xl font-semibold mb-4">
              Which area suits which priorities?
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="font-medium text-white mb-2">
                  Choose {a.name} if...
                </h3>
                <ul className="space-y-2 text-sm text-slate-300">
                  {a.strengths.slice(0, 3).map((strength) => (
                    <li key={strength} className="flex gap-2">
                      <span className="text-emerald-400">-</span>
                      {strength}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-medium text-white mb-2">
                  Choose {b.name} if...
                </h3>
                <ul className="space-y-2 text-sm text-slate-300">
                  {b.strengths.slice(0, 3).map((strength) => (
                    <li key={strength} className="flex gap-2">
                      <span className="text-emerald-400">-</span>
                      {strength}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-5 text-sm text-slate-400">
              {greenSpaceWinner
                ? `For green space, ${greenSpaceWinner} scores higher.`
                : "The areas are tied for green space."}{" "}
              {nightlifeArea
                ? `For nightlife, ${nightlifeArea} has the edge.`
                : "They are tied for nightlife."}{" "}
              {safetyArea
                ? `On safety, ${safetyArea} scores higher in the current model.`
                : "They have the same safety score in the current model."}
            </p>
          </section>

          {/* Strengths / tradeoffs */}
          <section className="grid sm:grid-cols-2 gap-6 mb-10">
            {[a, b].map((n) => (
              <div key={n.id}>
                <h2 className="text-xl font-semibold mb-4">{n.name}</h2>
                <p className="text-slate-300 text-sm mb-4">{n.summary}</p>
                <ul className="space-y-2 mb-4">
                  {n.strengths.map((s) => (
                    <li key={s} className="flex gap-2 text-sm text-slate-300">
                      <span className="text-emerald-400">✓</span>
                      {s}
                    </li>
                  ))}
                </ul>
                <ul className="space-y-2">
                  {n.tradeoffs.map((t) => (
                    <li key={t} className="flex gap-2 text-sm text-slate-400">
                      <span className="text-amber-400">→</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {/* FAQ */}
          <section className="mb-12">
            <h2 className="text-xl font-semibold mb-6">
              Frequently asked questions
            </h2>
            <div className="space-y-6">
              {faqItems.map((item) => (
                <div key={item.question}>
                  <h3 className="font-medium text-white mb-2">
                    {item.question}
                  </h3>
                  <p className="text-slate-300">{item.answer}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Related comparisons */}
          {relatedData.length > 0 && (
            <section className="mb-12">
              <h2 className="text-xl font-semibold mb-4">
                Compare {a.name} with similar areas
              </h2>
              <div className="flex flex-wrap gap-3">
                {relatedData.map((item) => {
                  if (!item) return null;
                  return (
                    <Link
                      key={item.slug}
                      href={`/compare/${item.slug}`}
                      className="rounded-lg bg-slate-900 border border-slate-800 px-4 py-2 text-sm hover:border-slate-600 transition-colors capitalize"
                    >
                      {item.a.name} vs {item.b.name}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Explore these areas — sends equity into the neighbourhood pages */}
          {exploreAreas.length > 0 && (
            <section className="mb-12">
              <h2 className="text-xl font-semibold mb-4">
                Explore these areas
              </h2>
              <div className="flex flex-wrap gap-3">
                {exploreAreas.map((n) => (
                  <Link
                    key={n.id}
                    href={`/neighbourhoods/${n.id}`}
                    className="rounded-lg bg-slate-900 border border-slate-800 px-4 py-2 text-sm hover:border-emerald-700/60 transition-colors"
                  >
                    Living in {n.name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="mb-12 rounded-lg bg-slate-900 border border-slate-800 p-6">
            <h2 className="text-xl font-semibold mb-3">
              Data sources and review date
            </h2>
            <p className="text-sm text-slate-300 mb-4">
              This comparison uses the same area model as the discovery tool.
              Rent data was last reviewed on{" "}
              <time dateTime={RENT_MARKET_REVIEW_AS_OF}>
                {RENT_MARKET_REVIEW_AS_OF}
              </time>
              .
            </p>
            <ul className="space-y-2 text-sm text-slate-400">
              {RENT_MARKET_SOURCE_DETAILS.map((source) => (
                <li key={source.label} className="flex gap-2">
                  <span className="text-emerald-400">-</span>
                  <a
                    href={source.url}
                    target={source.url.startsWith("http") ? "_blank" : undefined}
                    rel={source.url.startsWith("http") ? "noopener noreferrer nofollow" : undefined}
                    className="underline decoration-slate-700 underline-offset-2 hover:text-white"
                  >
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* CTA */}
          <section className="rounded-xl bg-slate-900 border border-slate-700 p-8 text-center">
            <h2 className="text-xl font-semibold mb-2">
              Still deciding? Try the discovery tool
            </h2>
            <p className="text-slate-300 mb-6">
              Enter your commute, salary and lifestyle preferences to get a
              personalised neighbourhood ranking.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={`/?source=comparison&compare=${a.id},${b.id}#finder`}
                className="inline-block rounded-lg bg-emerald-600 hover:bg-emerald-500 px-6 py-3 font-medium transition-colors"
              >
                Open the discovery tool →
              </Link>
              <Link
                href="/compare"
                className="inline-block rounded-lg border border-slate-700 px-6 py-3 font-medium text-slate-300 hover:text-white transition-colors"
              >
                More comparisons
              </Link>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}

function RoomAndCommuteDecision({ a, b }: { a: NonNullable<ReturnType<typeof getComparePageData>>["a"]; b: NonNullable<ReturnType<typeof getComparePageData>>["b"] }) {
  const ids = [a.id, b.id];
  const flatshare = ids.includes("elephant-castle") && ids.includes("bermondsey");
  const southWest = ids.includes("wimbledon") && ids.includes("putney");
  if (!flatshare && !southWest) return null;

  const rows = [a, b].map((area) => ({
    area,
    room: selectedRentGbp(area, "houseShareLowerEnd"),
    oneBed: selectedRentGbp(area, "oneBedFlat"),
    journeys: getNeighbourhoodPageData(area.id)?.commuteTimes ?? [],
  }));
  const cheaper = (key: "room" | "oneBed") =>
    rows[0][key] === rows[1][key]
      ? `Tie at ${gbp(rows[0][key])}/month`
      : `${rows[0][key] < rows[1][key] ? rows[0].area.name : rows[1].area.name} by ${gbp(Math.abs(rows[0][key] - rows[1][key]))}/month`;
  const destinations = flatshare ? ["marylebone", "bank", "canary-wharf"] : ["waterloo", "victoria", "bank"];
  return (
    <section className="mb-10 space-y-4 rounded-lg border border-slate-700 bg-slate-900 p-5">
      <h2 className="text-xl font-semibold">{flatshare ? "Elephant & Castle vs Bermondsey for flatsharers" : "Which is cheaper, and which is faster?"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="font-semibold">Cheaper rent (modelled)</h3>
          <p className="mt-2 text-sm">Lower-band room: {cheaper("room")}.</p>
          {!flatshare && <p className="text-sm">One-bed: {cheaper("oneBed")}.</p>}
          {rows.map(({ area, room }) => {
            const evidence = rentEvidenceFor(area.id, "houseShareLowerEnd");
            return <p key={area.id} className="mt-2 text-sm">{area.name}: about {gbp(room)} per room/month.<span className="block text-xs text-slate-400">{evidence?.scope}; reviewed {evidence?.checked}.</span></p>;
          })}
        </div>
        <div>
          <h3 className="font-semibold">Faster journey (destination matters)</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {destinations.map((id) => {
              const first = rows[0].journeys.find((item) => item.destinationId === id);
              const second = rows[1].journeys.find((item) => item.destinationId === id);
              if (!first || !second) return null;
              const winner = first.minutes === second.minutes ? "Tie" : first.minutes < second.minutes ? rows[0].area.name : rows[1].area.name;
              return <li key={id}><strong>{first.destinationLabel}: {winner}</strong><span className="block text-xs text-slate-400">{rows[0].area.name} ~{first.minutes} min ({first.sourceLabel}); {rows[1].area.name} ~{second.minutes} min ({second.sourceLabel}).</span></li>;
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-400">London model reviewed {COMMUTE_MODEL_REVIEW_AS_OF}. Area-to-hub estimates, not door-to-door times.</p>
        </div>
      </div>
      {flatshare && (
        <div className="space-y-2 text-sm text-slate-300">
          <p>Try Elephant &amp; Castle first if your daily journey favours its Bakerloo or Northern links; check Bermondsey if the Jubilee line is your main connection. For both, price the actual room including your share of bills, and walk from that door to your station.</p>
          <p>Examples checked {VERIFIED_LINE_CHECK_DATE}: {VERIFIED_LINE_OPTIONS.filter((o) => ids.includes(o.area) && o.changes === 0).map((o, index) => (
            <span key={o.destination}>{index > 0 ? "; " : ""}<a href={o.sources[0].url} className="text-emerald-300 underline">{o.from} to {o.to} ({o.instructions})</a></span>
          ))}.</p>
        </div>
      )}
      <p className="text-sm"><Link href="/guides/room-vs-studio-monthly-cost" className="text-emerald-300 underline">Compare rent, bills and your own commute costs</Link></p>
    </section>
  );
}
