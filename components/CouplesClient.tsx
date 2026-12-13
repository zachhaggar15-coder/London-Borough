"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ANALYTICS_EVENTS,
  hasFinderStarted,
  markFinderStarted,
  trackEvent,
  trackEventOnce,
} from "@/lib/analytics";
import { gbp } from "@/lib/affordability";
import { rankCouplesNeighbourhoods } from "@/lib/couples";
import { couplesLimitReasons, couplesShortlistPath, shortlistWithinLimits, suggestOneCouplesRelaxation } from "@/lib/couples-shortlist";
import { COUPLES_CONFIGS } from "@/lib/couples-config";
import type { CityId } from "@/lib/cities";
import { COMMUTE_MODEL_REVIEW_AS_OF, commuteSourceLabel } from "@/lib/commute-details";
import { LONDON_SCENARIO } from "@/lib/london-scenario";
import { RENT_MARKET_REVIEW_AS_OF } from "@/lib/data/rent-market";
import { formatApproxMinutes } from "@/lib/format";
import { PERSONALITIES } from "@/lib/personalities";
import { isRoomRentBasis, RENT_BASIS_OPTIONS, rentBasisLabel } from "@/lib/rent";
import type { CommuteEstimateSource, Destination, Neighbourhood, PersonalityKey, RentBasis, UserQuery } from "@/lib/types";

type CommuteMap = Record<string, number | undefined>;
type SourceMap = Record<string, CommuteEstimateSource | undefined>;

/**
 * Everything this tool needs that differs between cities.
 *
 * Deliberately a smaller slice than the CityData context the map uses:
 * the couples page is a standalone form with no map, and taking the whole
 * context would make it look like it renders one.
 *
 * Resolved inside this client component from a plain city id rather than
 * passed in as a prop, because a server component cannot hand functions
 * across the boundary — the rent adapter and the commute fetcher are both
 * functions, and passing the config directly fails at render.
 */
export type CouplesConfig = {
  neighbourhoods: Neighbourhood[];
  destinations: Destination[];
  /** Two destinations far enough apart that the default is a real compromise. */
  defaultDestinationAId: string;
  defaultDestinationBId: string;
  defaultBudgetGbp: number;
  selectedRent: (n: Neighbourhood, basis: RentBasis) => number;
  fetchCommute: (destination: Destination) => Promise<{ commute: CommuteMap; sources: SourceMap }>;
  areaHref: (id: string) => string;
};

export default function CouplesClient({ city, example = false }: { city: CityId; example?: boolean }) {
  const sample = city === "london" && example ? LONDON_SCENARIO : null;
  const config = COUPLES_CONFIGS[city];
  const { neighbourhoods, destinations, selectedRent } = config;
  const [destinationAId, setDestinationAId] = useState<string>(sample?.destinationA ?? config.defaultDestinationAId);
  const [destinationBId, setDestinationBId] = useState<string>(sample?.destinationB ?? config.defaultDestinationBId);
  const [maxA, setMaxA] = useState<number>(sample?.cap ?? 45);
  const [maxB, setMaxB] = useState<number>(sample?.cap ?? 45);
  const [budget, setBudget] = useState<number | null>(sample?.budget ?? config.defaultBudgetGbp);
  const [rentBasis, setRentBasis] = useState<RentBasis>(sample?.rentBasis ?? "oneBedFlat");
  const [personality, setPersonality] = useState<PersonalityKey>("balanced");
  const [retryCount, setRetryCount] = useState(0);
  const [commuteState, setCommuteState] = useState<{
    key: string;
    commuteA: CommuteMap;
    commuteB: CommuteMap;
    sourceA?: SourceMap;
    sourceB?: SourceMap;
    failed?: boolean;
  }>({ key: "", commuteA: {}, commuteB: {} });

  const destinationA = destinations.find((item) => item.id === destinationAId)!;
  const destinationB = destinations.find((item) => item.id === destinationBId)!;
  const commuteRequestKey = `${destinationAId}:${destinationBId}:${retryCount}`;

  const fetchCommute = config.fetchCommute;

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchCommute(destinationA), fetchCommute(destinationB)])
      .then(([a, b]) => {
        if (cancelled) return;
        setCommuteState({ key: commuteRequestKey, commuteA: a.commute, commuteB: b.commute, sourceA: a.sources, sourceB: b.sources });
      })
      .catch(() => {
        if (!cancelled) {
          setCommuteState({ key: commuteRequestKey, commuteA: {}, commuteB: {}, failed: true });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    city,
    commuteRequestKey,
    destinationAId,
    destinationBId,
    destinationA,
    destinationB,
    fetchCommute,
  ]);

  const commuteA = useMemo(
    () => (commuteState.key === commuteRequestKey ? commuteState.commuteA : {}),
    [commuteRequestKey, commuteState],
  );
  const commuteB = useMemo(
    () => (commuteState.key === commuteRequestKey ? commuteState.commuteB : {}),
    [commuteRequestKey, commuteState],
  );
  const loading = commuteState.key !== commuteRequestKey;
  const failed = !loading && commuteState.failed === true;

  const sharedQuery: UserQuery = useMemo(
    () => ({
      destination: destinationA,
      maxCommuteMinutes: Math.max(maxA, maxB),
      monthlyRentBudgetGbp: budget,
      annualSalaryGbp: null,
      rentBasis,
      rentBudgetShareOfTakeHome: 0.35,
      personality,
      lifestyleWeights: {},
    }),
    [destinationA, maxA, maxB, budget, rentBasis, personality],
  );

  const ranked = useMemo(
    () =>
      rankCouplesNeighbourhoods(neighbourhoods, {
        commuteA,
        commuteB,
        maxCommuteA: maxA,
        maxCommuteB: maxB,
        monthlyRentBudgetGbp: budget,
        rentBasis,
        sharedQuery,
        selectedRent,
      }),
    [
      neighbourhoods,
      commuteA,
      commuteB,
      maxA,
      maxB,
      budget,
      rentBasis,
      sharedQuery,
      selectedRent,
    ],
  );

  const roomBudget = isRoomRentBasis(rentBasis);
  const resultCount = useMemo(
    () => ranked.filter((item) => !item.isExcluded && item.commuteA != null && item.commuteB != null).length,
    [ranked],
  );
  // Record seeing real results after a deliberate input change, not an
  // automatic page view or an empty/error response. No inputs in the payload.
  useEffect(() => {
    if (!loading && !failed && resultCount > 0 && hasFinderStarted(`couples:${city}`)) {
      trackEventOnce(ANALYTICS_EVENTS.finderCompleted, { surface: "couples", city, result_count: resultCount }, `completed:couples:${city}`);
    }
  }, [city, loading, failed, resultCount, budget, maxA, maxB, rentBasis, personality]);
  const suggestions = !loading && !failed && city === "london"
    ? suggestOneCouplesRelaxation(ranked, maxA, maxB, budget)
    : null;
  const visible = loading || failed ? [] : ranked.filter((item) => !item.isExcluded).slice(0, 8);
  const shortlistIds = city === "london" && !loading && !failed
    ? shortlistWithinLimits(ranked, maxA, maxB, budget)
    : [];
  const sharePath = shortlistIds.length
    ? couplesShortlistPath(shortlistIds, rentBasis)
    : null;
  const [copyResult, setCopyResult] = useState<{ path: string; copied: boolean } | null>(null);
  const copyField = useRef<HTMLInputElement>(null);

  async function copyShortlist() {
    if (!sharePath) return;
    const url = new URL(sharePath, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopyResult({ path: sharePath, copied: true });
      trackEvent(ANALYTICS_EVENTS.resultsShared, { surface: "couples_shortlist", area_count: shortlistIds.length });
    } catch {
      setCopyResult({ path: sharePath, copied: false });
      // Existing read-only field is immediately available as a manual fallback.
      copyField.current?.focus();
      copyField.current?.select();
    }
  }

  return (
    <div
      className="grid gap-8 lg:grid-cols-[360px_1fr]"
      onChangeCapture={() => markFinderStarted(`couples:${city}`, { surface: "couples" })}
    >
      <aside className="rounded-lg border border-slate-800 bg-slate-900 p-5">
        <h2 className="mb-4 text-lg font-semibold">Two-person priorities</h2>
        {sample && (
          <button type="button" className="mb-3 text-sm text-emerald-300 underline" onClick={() => {
            setDestinationAId(sample.destinationA); setDestinationBId(sample.destinationB);
            setMaxA(sample.cap); setMaxB(sample.cap); setBudget(sample.budget);
            setRentBasis(sample.rentBasis); setPersonality("balanced");
          }}>Reset the fictional example</button>
        )}
        <div className="space-y-4">
          <PersonControl
            label="Person A works near"
            destinationId={destinationAId}
            destinations={destinations}
            max={maxA}
            onDestination={setDestinationAId}
            onMax={setMaxA}
          />
          <PersonControl
            label="Person B works near"
            destinationId={destinationBId}
            destinations={destinations}
            max={maxB}
            onDestination={setDestinationBId}
            onMax={setMaxB}
          />
          <Field label={roomBudget ? "Monthly rent budget per room" : "Monthly rent budget for the whole home"}>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400">£</span>
              <input
                aria-label={roomBudget ? "Monthly rent budget per room" : "Monthly rent budget for the whole home"}
                type="number"
                value={budget ?? ""}
                min={0}
                step={50}
                onChange={(event) =>
                  setBudget(
                    event.target.value === "" ? null : Number(event.target.value),
                  )
                }
                className="min-h-11 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-base sm:text-sm"
              />
            </div>
          </Field>
          <Field label="Housing type">
            <select
              value={rentBasis}
              onChange={(event) => setRentBasis(event.target.value as RentBasis)}
              className="min-h-11 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-base sm:text-sm"
            >
              {RENT_BASIS_OPTIONS.map((basis) => (
                <option key={basis} value={basis}>
                  {rentBasisLabel(basis)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Shared area style">
            <select
              value={personality}
              onChange={(event) => setPersonality(event.target.value as PersonalityKey)}
              className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm capitalize"
            >
              {PERSONALITIES.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </aside>

      <section>
        <div className="mb-5">
          <p className="text-sm uppercase tracking-wide text-emerald-400">
            Balanced commute ranking
          </p>
          <h2 className="mt-1 text-2xl font-semibold">
            Best compromise areas for both of you
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Ranked by worst commute, total commute burden, affordability and
            shared lifestyle fit. A one-sided 15/75-minute split is penalised
            heavily even if the average looks acceptable.
          </p>
          <p className="mt-2 text-sm text-slate-200">
            Caps: {maxA} min for Person A, {maxB} min for Person B.{" "}
            {budget && budget > 0 ? `${gbp(budget)} per ${roomBudget ? "room per " : ""}month` : "No positive rent budget set"} · {rentBasisLabel(rentBasis)}.
          </p>
        </div>

        {loading && (
          <div className="mb-4 rounded-md border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-400">
            Updating commute estimates...
          </div>
        )}

        {failed && (
          <div role="status" className="mb-4 rounded-md border border-slate-800 bg-slate-900 px-4 py-3 text-sm">
            Commute estimates could not load.{" "}
            <button type="button" className="text-emerald-300 underline" onClick={() => setRetryCount((count) => count + 1)}>
              Try again
            </button>
          </div>
        )}

        {city === "london" && !loading && !failed && shortlistIds.length < 3 && budget != null && budget > 0 && (
          <div className="mb-4 space-y-2 rounded-lg border border-amber-900 bg-slate-900 p-4 text-sm">
            <h3 className="font-semibold">Why there are fewer than three strict matches</h3>
            <p>Some areas exceed one or both commute caps, some exceed rent, and missing commute estimates do not count as matches. Your current limits have not changed.</p>
            {suggestions ? (
              <button type="button" className="rounded border border-amber-700 px-3 py-2 text-amber-100" onClick={() => {
                if (suggestions.field === "a") setMaxA(suggestions.value);
                else if (suggestions.field === "b") setMaxB(suggestions.value);
                else setBudget(suggestions.value);
                trackEvent(ANALYTICS_EVENTS.finderFilterRelaxed, { city, surface: "couples", filter_type: suggestions.field === "budget" ? "rent" : "commute" });
              }}>
                {suggestions.field === "budget" ? "Try £100 more rent" : `Try +5 min for Person ${suggestions.field.toUpperCase()}`} only · {suggestions.extra} more {suggestions.extra === 1 ? "match" : "matches"}
              </button>
            ) : <p>No additional match from the small one-filter changes tested. Adjust one of the limits manually or try another area type.</p>}
          </div>
        )}

        {city === "london" && !loading && !failed && (
          <div className="mb-5 rounded-lg border border-emerald-900 bg-slate-900 px-4 py-4">
            <h3 className="font-semibold">Share a shortlist</h3>
            {sharePath ? (
              <>
                <p className="mt-1 text-sm text-slate-300">
                  Top {shortlistIds.length} {shortlistIds.length === 1 ? "area" : "areas"} estimated to fit both commute limits and your rent budget.
                  The link only includes the area picks and rent type, not your work destinations or budget.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={copyShortlist}
                    className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-slate-950">
                    Copy shortlist link
                  </button>
                  <Link href={sharePath} target="_blank" rel="noopener noreferrer" className="text-sm text-emerald-300 underline">
                    Preview shortlist (opens in a new tab)
                  </Link>
                </div>
                <input ref={copyField} readOnly aria-label="Shortlist link"
                  value={typeof window === "undefined" ? sharePath : new URL(sharePath, window.location.origin).href}
                  onFocus={(event) => event.target.select()}
                  className="mt-3 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200"
                />
                <p role="status" className="text-sm text-slate-300">
                  {copyResult?.path === sharePath && (copyResult.copied ? "Link copied." : "Copy the link from the field above.")}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-slate-300">
                {budget == null || budget <= 0
                  ? "Enter a rent budget to make a shortlist."
                  : "No areas meet both commute limits and the rent budget. The results below may include trade-offs."}
              </p>
            )}
          </div>
        )}

        <div className="grid gap-4">
          {!loading && !failed && visible.length === 0 && (
            <p className="text-sm text-slate-300">Try a longer commute or a higher rent budget to see more areas.</p>
          )}
          {visible.map((item, index) => (
            <article
              key={item.neighbourhood.id}
              className="rounded-lg border border-slate-800 bg-slate-900 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">
                    #{index + 1} compromise pick
                  </p>
                  <h3 className="mt-1 text-xl font-semibold">
                    {item.neighbourhood.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    {item.neighbourhood.borough} · est. {gbp(item.selectedRentGbp)}/{roomBudget ? "room/month" : "month"}
                  </p>
                </div>
                <div className="rounded-md bg-emerald-600/20 px-3 py-2 text-sm font-semibold text-emerald-200">
                  {(item.matchScore * 10).toFixed(1)}/10
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Metric
                  label="Person A"
                  value={formatApproxMinutes(item.commuteA)}
                  hint={`${destinationA.label} · ${commuteSourceLabel(commuteState.sourceA?.[item.neighbourhood.id])}`}
                />
                <Metric
                  label="Person B"
                  value={formatApproxMinutes(item.commuteB)}
                  hint={`${destinationB.label} · ${commuteSourceLabel(commuteState.sourceB?.[item.neighbourhood.id])}`}
                />
                <Metric
                  label="Balance"
                  value={`${Math.round(item.balanceScore * 100)}%`}
                  hint="Worst commute + fairness"
                />
              </div>
              {city === "london" && (
                <p className="mt-2 text-xs text-slate-400">
                  Area-to-hub journeys (London model reviewed {COMMUTE_MODEL_REVIEW_AS_OF}; TfL durations may be cached up to one day); modelled {roomBudget ? "room" : "whole-home"} rent, reviewed {roomBudget ? RENT_MARKET_REVIEW_AS_OF : item.neighbourhood.rent.asOf}. Not a live quote.
                </p>
              )}
              {couplesLimitReasons(item, maxA, maxB, budget).length > 0 && <p className="mt-2 text-sm text-amber-200">Compromise: {couplesLimitReasons(item, maxA, maxB, budget).join("; ")}.</p>}
              <p className="mt-4 text-sm text-slate-300">{item.explanation}</p>
              <p className="mt-2 text-sm text-amber-200">{item.tradeoff}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function PersonControl({
  label,
  destinationId,
  destinations,
  max,
  onDestination,
  onMax,
}: {
  label: string;
  destinationId: string;
  destinations: Destination[];
  max: number;
  onDestination: (id: string) => void;
  onMax: (minutes: number) => void;
}) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3">
      <Field label={label}>
        <select
          value={destinationId}
          onChange={(event) => onDestination(event.target.value)}
          className="min-h-11 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-base sm:text-sm"
        >
          {destinations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="mt-3">
        <div className="mb-1 flex justify-between text-xs text-slate-400">
          <span>Max commute</span>
          <span>{max} min</span>
        </div>
        <input
          type="range"
          aria-label={`${label.split(" works")[0]} maximum commute`}
          min={20}
          max={90}
          step={5}
          value={max}
          onChange={(event) => onMax(Number(event.target.value))}
          className="min-h-8 w-full"
        />
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-300">
        {label}
      </span>
      {children}
    </label>
  );
}

function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3">
      <div className="text-[10px] uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold text-slate-100">{value}</div>
      <div className="text-xs text-slate-500">{hint}</div>
    </div>
  );
}

