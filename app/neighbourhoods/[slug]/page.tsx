import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getAllBoroughSlugs,
  getAllNeighbourhoodSlugs,
  getCommutePairPageData,
  getNeighbourhoodPageData,
  boroughSlug,
  londonRentMedians,
  lifestyleStanding,
  roomRentFor,
  SITE_URL,
} from "@/lib/seo-data";
import { LIFESTYLE_LABELS } from "@/lib/types";
import { NEIGHBOURHOOD_PROFILES } from "@/lib/data/neighbourhood-profiles";
import {
  RENT_MARKET_REVIEW_AS_OF,
  RENT_MARKET_SOURCE_DETAILS,
} from "@/lib/data/rent-market";
import { provenanceLabel } from "@/lib/provenance";
import { rentEvidenceFor, VERIFIED_LINE_CHECK_DATE, VERIFIED_LINE_OPTIONS } from "@/lib/london-roadmap";
import { selectedRentGbp } from "@/lib/rent";
import { PARKS, FACILITIES, ACCESS_NOTES } from "@/lib/area-evidence";
import { gbp } from "@/lib/affordability";
import { CONTENT_YEAR } from "@/lib/site-config";
import { councilTaxForBorough, formatPounds } from "@/lib/council-tax";
import { COUNCIL_TAX_YEAR } from "@/lib/data/council-tax";
import { zonesOf } from "@/lib/centrality";
import { COMMUTE_MODEL_REVIEW_AS_OF } from "@/lib/commute-details";
import { POSH_ANSWERS } from "@/lib/data/editorial/posh";

type Props = { params: Promise<{ slug: string }> };

const SEARCH_INTENT_TITLES: Record<string, string> = {
  "borough": "Living in Borough, Southwark: Borough vs London Bridge Stations",
  "barnes": "Living in Barnes: Barnes vs Barnes Bridge for Your Commute",
  "kingston": "Living in Kingston upon Thames: Rail, Rent & Station Walks",
  "marylebone-area": "Living in Marylebone: Marylebone vs Baker Street for Renters",
  "dalston": "Living in Dalston: Dalston Junction vs Dalston Kingsland",
  "greenwich": "Living in Greenwich: Rail and DLR vs North Greenwich Tube",
  "swiss-cottage": "Living in Swiss Cottage: Jubilee Line, Rent & Nearby Options",
  "holloway": "Living in Holloway: Piccadilly Line vs Upper Holloway Overground",
  "kennington": "Living in Kennington: Northern Line Branches, Rent & Commute",
  "east-dulwich": "Living in East Dulwich: Rail, Rent & the Walk to the Station",
  "lewisham": "Living in Lewisham: National Rail vs DLR for Your Commute",
  "hackney-central": "Living near Hackney Central: Central vs Hackney Downs",
  cricklewood: "Living in Cricklewood: Thameslink, Rent & Station Walks",
  stratford: "Living in Stratford: Stratford vs Stratford International",
  deptford: "Living in Deptford: Rail vs Deptford Bridge DLR & Rent",
  bermondsey: "Living in Bermondsey: London Bridge Commute & Renting",
  fulham: "Living in Fulham, London: Tube, Rent & Riverside",
  sutton: "Living in Sutton, London: Rail Commute, Rent & Area Guide",
  walthamstow: "Living in Walthamstow: Victoria Line, Rent & Local Trade-offs",
  shoreditch: "Is Shoreditch Expensive to Live In? Rent & Noise Trade-offs",
  "islington": "Living in Islington: Angel vs Highbury, Rent & Transport",
  "ealing": "Living in Ealing: Ealing Broadway, West Ealing & Renting",
  "kensington": "Living in Kensington: High Street vs South Kensington & Rent",
  "maida-vale": "Living in Maida Vale: Warwick Avenue, Bakerloo Line & Rent",

  archway: `Living in Archway: rent, Tube & area guide (${CONTENT_YEAR})`,
  // Search Console (Sept 2026): these pages rank on page one for "is X
  // posh?" / "is X expensive?" but a generic title drew no clicks. The title
  // names the question; the page answers it in an H2 and the FAQ schema.
  chiswick: `Is Chiswick posh? Living in Chiswick: rent & area guide (${CONTENT_YEAR})`,
  putney: `Is Putney posh? Living in Putney: rent & area guide (${CONTENT_YEAR})`,
  richmond: `Is Richmond posh? Living in Richmond: rent & area guide (${CONTENT_YEAR})`,
  tooting: `Is Tooting posh? Living in Tooting: rent & area guide (${CONTENT_YEAR})`,
  kilburn: "Living in Kilburn, London: Rent & Jubilee Line Commute",
  hammersmith: "Living in Hammersmith: Rent, Tube Lines & Riverside",
};

// Pages whose title asks "is X expensive?": the description leads with the
// answer instead of the generic summary.
const EXPENSIVE_INTENT = new Set(["shoreditch"]);

const LIVING_ANSWERS: Partial<Record<string, string>> = {
  kilburn: "Shortlist Kilburn if you want a Zone 2 Jubilee line commute and are happy living near a busy high street. Check the walk to Kilburn station and visit your exact street at the times you’ll be home.",
  hammersmith: "Shortlist Hammersmith if a choice of Tube lines and Thames Path walks matter more to you than a quiet town centre. Check which Hammersmith station you’ll use: the District and Piccadilly lines use a separate station from the Circle and Hammersmith & City lines.",
};

const LIVING_EXPERIMENT_OPENERS: Partial<Record<string, string>> = {
  "borough": "This guide covers the Borough neighbourhood in Southwark, not a whole London borough. For a flat near Borough station, compare its Northern line journey with the walk to London Bridge for Jubilee line or National Rail connections.",
  "barnes": "Check whether the flat is nearer Barnes or Barnes Bridge before comparing commutes. They are separate railway stations, so use the one you can realistically walk to and check whether the train serves your destination.",
  "kingston": "Start with the walk to Kingston station and check trains towards Waterloo for your usual hours. Compare that full journey with a listing nearer another station before deciding whether the riverside location is worth the trade-off.",
  "marylebone-area": "For a flat here, compare the walk to Marylebone for the Bakerloo line with Baker Street for other Tube lines, including the Jubilee and Metropolitan. This is a guide to living in the area, so use your actual street when comparing the stations.",
  "dalston": "Dalston Junction is on the Windrush line and Dalston Kingsland is on the Mildmay line. They are separate stations: check which serves your destination before assuming a listing near one is equally convenient for the other.",
  "greenwich": "Greenwich station offers National Rail and the DLR. North Greenwich is a different station on the Jubilee line. Map the walk or bus journey from the flat first, particularly if your commute depends on the Jubilee line.",
  "swiss-cottage": "Use Swiss Cottage station for the Jubilee line, and check the walk to Finchley Road if the Metropolitan line would suit your commute better. Test both journeys from the address rather than comparing station-to-station times alone.",
  "holloway": "Holloway Road is on the Piccadilly line, while Upper Holloway is an Overground station. Check which is actually useful from the flat, especially if a listing gives an area name but does not name the station.",
  "kennington": "For a flat near Kennington station, check whether your northbound trip needs the Bank or Charing Cross branch of the Northern line. Compare the full door-to-door route at your regular hours rather than treating every northbound train as interchangeable.",
  "east-dulwich": "Start by checking the walk from the flat to East Dulwich railway station. If the walk is longer than you want, compare the bus leg and any change on your actual commute before ruling the area in or out.",
  "lewisham": "Lewisham station has National Rail and the DLR. Compare both for your destination and check the walking leg from each flat; a better train time may not make up for a longer walk or a change.",
  "hackney-central": "Hackney Central and Hackney Downs are linked but serve different Overground routes. Use the station your journey actually needs, then check the door-to-platform walk before comparing local listings.",
  cricklewood: "Start with the walk from the flat to Cricklewood station, then check which Thameslink trains serve your destination. If a listing mentions the Tube, map that walk separately before comparing it with the rail option.",
  stratford: "For the Central, Jubilee or Elizabeth line, plan your commute from Stratford station. Stratford International is a different station, with its own DLR stop. Check the walking route to the station you actually need before shortlisting a flat.",
  deptford: "Deptford rail station is on Deptford High Street; Deptford Bridge is a separate DLR station. Test your usual journey from each one, then compare the door-to-station walk from the flat rather than judging both by the same commute.",
  "islington": "Choose between Angel for the Northern line and Highbury & Islington for the Victoria line. Compare the walk from each flat and visit at the time you’d normally come home; Upper Street is busier at night than the residential streets off it.",
  "ealing": "Check whether the flat is actually closer to Ealing Broadway or West Ealing. Both have Elizabeth line service, but Ealing Broadway also has the Central and District lines. Compare the walking leg and check which trains stop at your station at commute time.",
  "kensington": "Compare High Street Kensington with South Kensington before choosing a flat. Both have District and Circle line service, but South Kensington adds the Piccadilly line. Try the walk to the station you’d use most and compare like-for-like rent estimates.",
  "maida-vale": "Compare the walk to Maida Vale and Warwick Avenue when shortlisting a flat. Both stations are on the Bakerloo line, so the better choice depends on your address. Check how often you’d use Little Venice or Paddington Recreation Ground as well as the station.",
  bermondsey: "Shortlist Bermondsey if you want the Jubilee line or a walk to London Bridge. Compare addresses near Bermondsey station with those closer to London Bridge: the best option depends on your actual walk, what you can rent and how often you need larger green spaces.",
  fulham: "Shortlist Fulham if a District line commute and access to the Thames matter to you. Check the walk from each listing to Fulham Broadway and whether your normal journey needs a change before comparing rent and bills.",
  sutton: "Shortlist Sutton if a National Rail commute from Zone 5 works at your usual travel times. Check the station walk and last train you could realistically catch, then compare the total rent and travel cost with a nearer option.",
  walthamstow: "Shortlist Walthamstow if you want a direct Victoria line commute and access to the Wetlands. Compare the walk from your listing to Walthamstow Central with a listing near Leyton on the Central line: the better area can change with your workplace.",
  shoreditch: "Shortlist Shoreditch if walking towards the City and having nightlife nearby matter more to you than quiet evenings. Check the dated rent estimate below against live listings and visit your exact street after dark before deciding whether the trade-off suits you.",
};

export const dynamicParams = false;

export async function generateStaticParams() {
  return getAllNeighbourhoodSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = getNeighbourhoodPageData(slug);
  if (!data) return {};

  const { neighbourhood: n } = data;
  const zoneStr =
    zonesOf(n).length > 1
      ? `Zones ${zonesOf(n).join("–")}`
      : `Zone ${zonesOf(n)[0]}`;
  const title =
    SEARCH_INTENT_TITLES[slug] ??
    `Living in ${n.name}: rent, transport & area guide (${CONTENT_YEAR})`;
  const rentFacts = `one-bed rent around £${n.rent.oneBedMedianGbp.toLocaleString()}/month, ${zoneStr}, commute times, council tax and the trade-offs.`;
  const { oneBed: londonMedianOneBed } = londonRentMedians();
  const rentVsMedian = n.rent.oneBedMedianGbp - londonMedianOneBed;
  const opening = LIVING_EXPERIMENT_OPENERS[slug]?.split(". ")[0]?.replace(/\.$/, "");
  const description = LIVING_ANSWERS[slug] ?? (POSH_ANSWERS[slug]
    ? `${POSH_ANSWERS[slug].short} Plus ${rentFacts}`
    : EXPENSIVE_INTENT.has(slug)
      ? `${rentVsMedian > 0 ? "Yes" : "Not especially"}: a one-bed in ${n.name} averages £${n.rent.oneBedMedianGbp.toLocaleString()}/month, £${Math.abs(rentVsMedian).toLocaleString()} ${rentVsMedian > 0 ? "above" : "below"} the London median. Plus ${zoneStr}, commute times, council tax and the trade-offs.`
      : opening
        ? `${opening}. See rent estimates and transport trade-offs.`
        : `What living in ${n.name} is actually like: ${rentFacts}`);

  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/neighbourhoods/${slug}` },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/neighbourhoods/${slug}`,
      type: "article",
    },
  };
}

export default async function NeighbourhoodPage({ params }: Props) {
  const { slug } = await params;
  const data = getNeighbourhoodPageData(slug);
  if (!data) notFound();

  const {
    neighbourhood: n,
    commuteTimes,
    bestDestination,
    topPersonalities,
    similarAreaGroups,
    relatedComparisonSlugs,
  } = data;

  const zoneStr =
    zonesOf(n).length > 1
      ? `Zones ${zonesOf(n).join(" & ")}`
      : `Zone ${zonesOf(n)[0]}`;

  const primaryBorough = n.borough.split("/")[0].trim();
  const bSlug = boroughSlug(primaryBorough);
  // The City of London is not one of the 32 borough pages.
  const hasBoroughPage = getAllBoroughSlugs().includes(bSlug);
  const profile = NEIGHBOURHOOD_PROFILES[n.id] ?? [];
  const allLines = [...new Set(n.mainStations.flatMap((s) => s.lines))];

  // Typical room-in-a-share cost, so the page answers the sharer's budget
  // question alongside the one- and two-bed figures.
  const roomRent = roomRentFor(n);
  const areaEvidence = [
    ...PARKS.filter(x=>x.areaId===slug).map(x=>({...x,href:"/area-evidence/parks-and-running"})),
    ...FACILITIES.filter(x=>x.areaId===slug).map(x=>({...x,href:"/area-evidence/free-facilities"})),
    ...ACCESS_NOTES.filter(x=>x.areaId===slug).map(x=>({...x,href:"/area-evidence/walking-barriers"})),
  ];
  const rentScope = rentEvidenceFor(slug, "houseShareLowerEnd");
  const starterRoom = selectedRentGbp(n, "houseShareLowerEnd");
  const verifiedRoute = ["kilburn", "wood-green"].includes(slug)
    ? VERIFIED_LINE_OPTIONS.find((option) => option.area === slug)
    : null;

  // "Is it expensive?" — rent vs the London-wide median across tracked areas.
  const { oneBed: londonMedianOneBed, count: trackedCount } = londonRentMedians();
  const rentVsMedian = n.rent.oneBedMedianGbp - londonMedianOneBed;
  const expensiveAnswer =
    rentVsMedian === 0
      ? `A one-bed in ${n.name} averages £${n.rent.oneBedMedianGbp.toLocaleString()}/month — right on the London-wide median of £${londonMedianOneBed.toLocaleString()} across the ${trackedCount} areas we track. So on rent, ${n.name} is about average for London.`
      : rentVsMedian > 0
      ? `A one-bed in ${n.name} averages £${n.rent.oneBedMedianGbp.toLocaleString()}/month — about £${rentVsMedian.toLocaleString()} above the London-wide median of £${londonMedianOneBed.toLocaleString()} (across ${trackedCount} tracked areas). On rent alone, ${n.name} is more expensive than the typical London neighbourhood.`
      : `A one-bed in ${n.name} averages £${n.rent.oneBedMedianGbp.toLocaleString()}/month — about £${Math.abs(rentVsMedian).toLocaleString()} below the London-wide median of £${londonMedianOneBed.toLocaleString()} (across ${trackedCount} tracked areas). On rent alone, ${n.name} is cheaper than the typical London neighbourhood.`;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Neighbourhoods",
        item: `${SITE_URL}/neighbourhoods`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: n.name,
        item: `${SITE_URL}/neighbourhoods/${slug}`,
      },
    ],
  };

  const placeSchema = {
    "@context": "https://schema.org",
    "@type": "Place",
    name: n.name,
    description: n.summary,
    address: {
      "@type": "PostalAddress",
      addressLocality: n.name,
      addressRegion: n.borough,
      addressCountry: "GB",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: n.centroid.lat,
      longitude: n.centroid.lng,
    },
  };

  // Extra FAQ items rendered below the two intent H2s. Kept as one source so
  // the visible copy and the JSON-LD never drift apart (Google drops FAQ
  // schema whose answer text isn't visible on the page).
  const bankCommute = commuteTimes.find((c) => c.destinationId === "bank");
  const rentAnswer = `The average 1-bedroom flat in ${n.name} costs around £${n.rent.oneBedMedianGbp.toLocaleString()} per month and a 2-bedroom around £${n.rent.twoBedMedianGbp.toLocaleString()} per month. If you are sharing, a room in a shared flat runs about £${roomRent.toLocaleString()} per month (market review estimates).`;
  const commuteAnswer = bestDestination
    ? `The fastest commute from ${n.name} is to ${bestDestination.destinationLabel} at approximately ${bestDestination.minutes} minutes by public transport.${bankCommute ? ` The commute to Bank/City is around ${bankCommute.minutes} minutes.` : ""}`
    : `${n.name} is in ${zoneStr} and is served by ${n.mainStations[0]?.name ?? "local public transport"}.`;
  // Safety is one of the highest-volume questions asked about any London
  // area. We answer it from our own composite lifestyle score and say so
  // plainly — this is a curated review score, not police recorded-crime
  // data, and the copy must not imply otherwise.
  const safetyStanding = lifestyleStanding("safety", n.lifestyle.safety);
  const safetyBand =
    n.lifestyle.safety >= 8
      ? "which is among the areas that review most consistently well on this"
      : n.lifestyle.safety >= 7
        ? "which is a little above the middle of that range"
        : n.lifestyle.safety >= 6
          ? "which is around the middle of that range"
          : "which is at the lower end of that range";
  const safetyCaveat = n.tradeoffs.find((t) =>
    /night|edgy|safe|crime/i.test(t),
  );
  const safetyAnswer = `${n.name} scores ${n.lifestyle.safety} out of 10 on our safety measure. Across the ${safetyStanding.total} London areas we track that measure runs from ${safetyStanding.min} to ${safetyStanding.max}, ${safetyBand}: ${safetyStanding.higher} of the areas we cover score higher. That score is a curated review of how an area is generally regarded, not police recorded-crime data, so treat it as a starting point rather than a verdict. ${safetyCaveat ? `The caveat most often raised about ${n.name} is: ${safetyCaveat.toLowerCase()}.` : `Like anywhere in London it varies street by street, and feels different at 11pm than at 11am.`} For official figures, check the Metropolitan Police crime map for the specific postcode, and walk the route from the station to any flat you are considering after dark before you sign.`;

  const boroughTax = councilTaxForBorough(n.borough.split("/")[0].trim());
  const councilTaxAnswer = boroughTax
    ? `${n.name} is in ${boroughTax.borough}, where council tax is ${formatPounds(boroughTax.bandDGbp)} a year at Band D for ${COUNCIL_TAX_YEAR} — about £${boroughTax.bands[3].monthlyOverTenGbp} a month over the usual 10 instalments. That ranks ${boroughTax.rank} of ${boroughTax.totalRanked} London boroughs from cheapest to most expensive. A room in a house share here usually includes it; a flat on your own tenancy will not. Living alone, you can claim a 25% single-person discount.`
    : null;

  const extraFaqItems: { question: string; answer: string }[] = [
    { question: `What is the average rent in ${n.name}?`, answer: rentAnswer },
    ...(councilTaxAnswer
      ? [
          {
            question: `How much is council tax in ${n.name}?`,
            answer: councilTaxAnswer,
          },
        ]
      : []),
    ...(bestDestination
      ? [
          {
            question: `How long is the commute from ${n.name}?`,
            answer: commuteAnswer,
          },
        ]
      : []),
  ];

  const poshAnswer = POSH_ANSWERS[n.id]?.answer;

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      ...(poshAnswer
        ? [
            {
              "@type": "Question",
              name: `Is ${n.name} posh?`,
              acceptedAnswer: { "@type": "Answer", text: poshAnswer },
            },
          ]
        : []),
      {
        "@type": "Question",
        name: `Is ${n.name} expensive?`,
        acceptedAnswer: { "@type": "Answer", text: expensiveAnswer },
      },
      {
        "@type": "Question",
        name: `Is ${n.name} safe?`,
        acceptedAnswer: { "@type": "Answer", text: safetyAnswer },
      },
      ...extraFaqItems.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(placeSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <div className="min-h-screen bg-slate-950 text-slate-100">
        {/* Nav */}
        <nav className="border-b border-slate-800 px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-5xl min-w-0 flex-wrap items-center gap-2 text-sm text-slate-400">
            <Link href="/" className="hover:text-white transition-colors">
              Where in London
            </Link>
            <span>/</span>
            <Link
              href="/neighbourhoods"
              className="hover:text-white transition-colors"
            >
              Neighbourhoods
            </Link>
            <span>/</span>
            <span className="min-w-0 break-words text-slate-200">{n.name}</span>
          </div>
        </nav>

        <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
          {/* Header */}
          <header className="mb-10">
            <div className="flex flex-wrap gap-2 mb-3">
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
                {n.borough}
              </span>
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
                {zoneStr}
              </span>
            </div>
            <h1 className="mb-4 break-words text-3xl font-bold tracking-tight sm:text-4xl">
              Living in {n.name}
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl">{LIVING_ANSWERS[slug] ?? LIVING_EXPERIMENT_OPENERS[slug] ?? n.summary}</p>
            <p className="mt-4 text-sm text-slate-500 max-w-2xl">
              Rent and commute figures are decision-support estimates, not live
              property listings or guaranteed routes.{" "}
              <Link
                href="/methodology"
                className="text-emerald-300 hover:text-emerald-200"
              >
                Read the methodology.
              </Link>
            </p>
          </header>

          {areaEvidence.length>0&&<section className="mb-8 rounded border border-slate-800 bg-slate-900 p-4">
            <h2 className="font-semibold">Nearby places and access checks</h2><ul className="mt-2 space-y-2 text-sm">{areaEvidence.map(x=><li key={x.name}><Link href={x.href} className="text-emerald-300 underline">{x.name}</Link><p className="text-slate-300">{x.note}</p></li>)}</ul>
          </section>}
          {/* Quick stats */}
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-5 mb-12">
            {[
              {
                label: "Est. room in a share",
                value: `£${roomRent.toLocaleString()}/mo`,
              },
              {
                label: "Est. 1-bed rent",
                value: `£${n.rent.oneBedMedianGbp.toLocaleString()}/mo`,
              },
              {
                label: "Est. 2-bed rent",
                value: `£${n.rent.twoBedMedianGbp.toLocaleString()}/mo`,
              },
              { label: "Transport zone", value: zoneStr },
              {
                label: "Fastest estimate",
                value: bestDestination
                  ? `~${bestDestination.minutes} min`
                  : "—",
              },
            ].map(({ label, value }) => (
              <div
                key={label}
                className="rounded-lg bg-slate-900 border border-slate-800 p-4"
              >
                <p className="text-xs text-slate-400 mb-1">{label}</p>
                <p className="text-xl font-semibold">{value}</p>
              </div>
            ))}
          </section>

          {verifiedRoute && (
            <section className="mb-12 rounded-lg border border-slate-700 bg-slate-900 p-5">
              <h2 className="text-xl font-semibold">A room budget and a route to check</h2>
              <p className="mt-2 text-sm text-slate-300">Lower-band room: around {gbp(starterRoom)} per room/month. {rentScope?.scope}, reviewed {rentScope?.checked}; not a live quote or a promise about bills.</p>
              <p className="mt-2 text-sm text-slate-300">
                Route example: {verifiedRoute.from} to {verifiedRoute.to} on the {verifiedRoute.instructions}, no changes on this option.
                Stop-to-stop service checked {VERIFIED_LINE_CHECK_DATE}; verify walking, waiting and disruption separately.
                {" "}<a href={verifiedRoute.sources[0].url} className="text-emerald-300 underline">{verifiedRoute.sources[0].name}</a>
              </p>
            </section>
          )}

          {/* Data provenance line */}
          <p className="-mt-8 mb-12 text-xs text-slate-500">
            Modelled area rents, not live listings. Room inputs reviewed{" "}
            <time dateTime={RENT_MARKET_REVIEW_AS_OF}>
              {RENT_MARKET_REVIEW_AS_OF}
            </time>
            . {rentScope?.scope}. Whole-home model: {provenanceLabel(n.rent)}.{" "}
            <Link
              href="/methodology"
              className="text-slate-400 hover:text-white underline transition-colors"
            >
              Methodology
            </Link>
            .
          </p>

          {/*
            The written profile is the part of this page that is not derived
            from the dataset — the reason it exists as a page at all. The two
            questions below it are computed, and say so.
          */}
          {profile.length > 0 && (
            <section className="mb-12 max-w-3xl">
              <h2 className="text-xl font-semibold mb-3">
                What living in {n.name} is like
              </h2>
              <div className="space-y-4">
                {profile.map((paragraph) => (
                  <p key={paragraph} className="leading-relaxed text-slate-300">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          )}

          <section className="mb-12 space-y-8">
            {poshAnswer && (
              <div>
                <h2 className="text-xl font-semibold mb-3">
                  Is {n.name} posh?
                </h2>
                <p className="text-slate-300">{poshAnswer}</p>
              </div>
            )}
            <div>
              <h2 className="text-xl font-semibold mb-3">
                Is {n.name} expensive?
              </h2>
              <p className="text-slate-300">{expensiveAnswer}</p>
            </div>
            <div>
              <h2 className="text-xl font-semibold mb-3">Is {n.name} safe?</h2>
              <p className="text-slate-300">{safetyAnswer}</p>
            </div>
          </section>

          {/* Transport */}
          <section className="mb-12">
            <h2 className="text-xl font-semibold mb-4">
              Transport from {n.name}
            </h2>
            <div className="space-y-3 mb-4">
              {n.mainStations.map((s) => (
                <div
                  key={s.name}
                  className="flex items-start gap-3 rounded-lg bg-slate-900 border border-slate-800 px-4 py-3"
                >
                  <div className="flex-1">
                    <p className="font-medium text-sm">{s.name}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {s.lines.map((l) => (
                        <span
                          key={l}
                          className="text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded"
                        >
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {allLines.length > 0 && (
              <p className="text-sm text-slate-400">
                {n.name} is served by the{" "}
                {allLines.slice(0, -1).join(", ")}
                {allLines.length > 1 ? " and " : ""}
                {allLines[allLines.length - 1]}.
              </p>
            )}
          </section>

          {/* Commute times */}
          <section className="mb-12">
            <h2 className="text-xl font-semibold mb-2">
              Commute times from {n.name}
            </h2>
            <p className="text-sm text-slate-400 mb-6">
              Estimated typical commute times to major London destinations by
              public transport. The London model was reviewed {COMMUTE_MODEL_REVIEW_AS_OF}; each row distinguishes reviewed matrix from distance-based estimates. Exact routes and interchange patterns can vary
              by time of day.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-left text-slate-400">
                    <th className="pb-3 font-medium">Destination</th>
                    <th className="pb-3 font-medium text-right">
                      Commute time
                    </th>
                    <th className="pb-3 font-medium text-right">
                      Estimate source
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {commuteTimes.map((c) => (
                    <tr
                      key={c.destinationId}
                      className="border-b border-slate-800/50"
                    >
                      <td className="py-3 font-medium">
                        <Link
                          href={`/commute/${c.destinationId}`}
                          className="hover:text-emerald-400 transition-colors"
                        >
                          {c.destinationLabel}
                        </Link>
                      </td>
                      <td className="py-3 text-right tabular-nums">
                        <span className="text-emerald-400 font-mono">
                          ~{c.minutes} min
                        </span>
                      </td>
                      <td className="py-3 text-right text-slate-500 text-xs">
                        {c.sourceLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Lifestyle profile */}
          <section className="mb-12">
            <h2 className="text-xl font-semibold mb-6">
              {n.name} lifestyle profile
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {(
                Object.entries(n.lifestyle) as [
                  keyof typeof LIFESTYLE_LABELS,
                  number,
                ][]
              )
                .sort(([, a], [, b]) => b - a)
                .map(([key, score]) => (
                  <div
                    key={key}
                    className="rounded-lg bg-slate-900 border border-slate-800 p-3"
                  >
                    <p className="text-xs text-slate-400 mb-2">
                      {LIFESTYLE_LABELS[key]}
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${score * 10}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium tabular-nums">
                        {score}/10
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </section>

          {/* Strengths + Tradeoffs */}
          <section className="grid sm:grid-cols-2 gap-6 mb-12">
            <div>
              <h2 className="text-xl font-semibold mb-4">
                {n.name} strengths
              </h2>
              <ul className="space-y-2">
                {n.strengths.map((s) => (
                  <li key={s} className="flex gap-2 text-slate-300">
                    <span className="text-emerald-400 mt-0.5 flex-shrink-0">
                      ✓
                    </span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-xl font-semibold mb-4">Trade-offs</h2>
              <ul className="space-y-2">
                {n.tradeoffs.map((t) => (
                  <li key={t} className="flex gap-2 text-slate-300">
                    <span className="text-amber-400 mt-0.5 flex-shrink-0">
                      →
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Who it suits */}
          {topPersonalities.length > 0 && (
            <section className="mb-12 rounded-lg bg-slate-900 border border-slate-800 p-6">
              <h2 className="text-xl font-semibold mb-4">
                Who {n.name} suits best
              </h2>
              <ul className="space-y-2">
                {topPersonalities.map((p) => (
                  <li key={p} className="flex gap-2 text-slate-300 capitalize">
                    <span className="text-emerald-400 flex-shrink-0">→</span>
                    {p}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* FAQ */}
          <section className="mb-12">
            <h2 className="text-xl font-semibold mb-6">
              Frequently asked questions
            </h2>
            <div className="space-y-6">
              {extraFaqItems.map((item) => (
                <div key={item.question}>
                  <h3 className="font-medium text-white mb-2">
                    {item.question}
                  </h3>
                  <p className="text-slate-300">{item.answer}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Similar areas — one block, not five overlapping ones. */}
          {similarAreaGroups.mostSimilar.length > 0 && (
            <section className="mb-12">
              <h2 className="text-xl font-semibold mb-4">
                Similar areas to {n.name}
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {similarAreaGroups.mostSimilar.map(({ neighbourhood: other, reason }) => (
                  <Link
                    key={other.id}
                    href={`/neighbourhoods/${other.id}`}
                    className="rounded-lg bg-slate-900 border border-slate-800 px-4 py-3 hover:border-slate-600 transition-colors"
                  >
                    <p className="font-medium text-sm">{other.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {other.borough} · £
                      {other.rent.oneBedMedianGbp.toLocaleString()}/mo 1-bed
                    </p>
                    <p className="text-xs text-slate-300 mt-2">{reason}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Travel from this area to the curated comparison pairs. Points at
              /compare, which now carries the journey-time content that used to
              live on the separate (and near-duplicate) /commute/route pages. */}
          {relatedComparisonSlugs.length > 0 && (
            <section className="mb-12">
              <h2 className="text-xl font-semibold mb-4">
                Getting from {n.name} to nearby areas
              </h2>
              <div className="flex flex-wrap gap-3">
                {relatedComparisonSlugs.map((compSlug) => {
                  const pairData = getCommutePairPageData(
                    compSlug.replace("-vs-", "-to-"),
                  );
                  if (!pairData) return null;
                  const other =
                    pairData.a.id === n.id ? pairData.b : pairData.a;
                  return (
                    <Link
                      key={compSlug}
                      href={`/compare/${compSlug}`}
                      className="rounded-lg bg-slate-900 border border-slate-800 px-4 py-2 text-sm hover:border-slate-600 transition-colors"
                    >
                      {n.name} to {other.name}
                      <span className="ml-2 text-slate-400 tabular-nums">
                        ~{pairData.minutes} min
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Borough link */}
          {hasBoroughPage && (
            <section className="mb-12 grid gap-3 sm:grid-cols-2">
              <Link
                href={`/boroughs/${bSlug}`}
                className="flex items-center justify-between rounded-lg bg-slate-900 border border-slate-800 px-5 py-4 hover:border-slate-600 transition-colors"
              >
                <div>
                  <p className="font-medium">
                    {n.name} is in {primaryBorough}
                  </p>
                  <p className="text-sm text-slate-400">
                    See all neighbourhoods in this borough →
                  </p>
                </div>
              </Link>
            </section>
          )}

          <section className="mb-12 rounded-lg bg-slate-900 border border-slate-800 p-6">
            <h2 className="text-xl font-semibold mb-3">
              Data context
            </h2>
            <p className="text-sm text-slate-300">
              Rent estimates use {provenanceLabel(n.rent)}. Commute estimates
              combine reviewed static journey times for common destinations with
              distance-based fallback estimates where no reviewed pair exists.
              The commute method was last audited on{" "}
              <time dateTime={COMMUTE_MODEL_REVIEW_AS_OF}>{COMMUTE_MODEL_REVIEW_AS_OF}</time>.
            </p>
            <ul className="mt-3 space-y-1 text-xs text-slate-400">
              {RENT_MARKET_SOURCE_DETAILS.map((source) => (
                <li key={source.label}>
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
            <a
              href="https://tfl.gov.uk/plan-a-journey/"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-3 inline-block text-xs text-sky-300 underline underline-offset-2 hover:text-sky-100"
            >
              Verify an exact journey with TfL
            </a>
          </section>

          {/* CTA */}
          <section className="rounded-xl bg-slate-900 border border-slate-700 p-8 text-center">
            <h2 className="text-xl font-semibold mb-2">
              Find out if {n.name} is right for you
            </h2>
            <p className="text-slate-300 mb-6">
              Enter your commute destination, salary and lifestyle to get a
              personalised neighbourhood ranking that includes {n.name}.
            </p>
            <Link
              href={`/?source=neighbourhood&compare=${n.id}#finder`}
              className="inline-block rounded-lg bg-emerald-600 hover:bg-emerald-500 px-6 py-3 font-medium transition-colors"
            >
              Open the discovery tool →
            </Link>
          </section>
        </main>
      </div>
    </>
  );
}
