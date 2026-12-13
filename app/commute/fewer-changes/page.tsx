import Link from "next/link";
import LondonDecisionPage, { londonDecisionMetadata } from "@/components/LondonDecisionPage";
import { lowChangeOptions, VERIFIED_LINE_CHECK_DATE } from "@/lib/london-roadmap";

const title = "London commutes with fewer changes";
export const metadata = londonDecisionMetadata(title,
  "Compare verified direct Tube examples and a one-change alternative. Start with fewer changes, not an unverified estimate.",
  "/commute/fewer-changes");

export default function FewerChanges() {
  const options = lowChangeOptions();
  return (
    <LondonDecisionPage title={title} intro="For some commutes, staying on one train is worth more than saving a few minutes. The routes below are checked stop-to-stop examples, sorted by the number of changes for the option shown. They are not estimates of which neighbourhood is fastest.">
      <p className="mb-4 text-sm text-slate-400">Route evidence checked {VERIFIED_LINE_CHECK_DATE}. Walking to the station, waits, lifts and service disruptions are not included. Routes without checked changes are not ranked.</p>
      <ol className="grid gap-4 sm:grid-cols-2">
        {options.map((option) => (
          <li key={`${option.area}-${option.destination}`} className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm font-semibold text-emerald-300">{option.changes === 0 ? "Direct · 0 changes" : `${option.changes} change`}</p>
            <h2 className="mt-1 text-lg font-semibold">{option.from} to {option.to}</h2>
            <p className="mt-2 text-sm text-slate-300">{option.instructions}</p>
            <ul className="mt-3 space-y-1 text-sm text-emerald-300">
              {option.sources.map((source) => <li key={source.url}><a className="underline" href={source.url}>{source.name}</a></li>)}
              <li><Link className="underline" href={`/neighbourhoods/${option.area}`}>Read the starting area guide</Link></li>
            </ul>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-slate-300">Before signing or viewing, <a className="text-emerald-300 underline" href="https://tfl.gov.uk/plan-a-journey/">check TfL Journey Planner</a> from the actual address at your normal travel time.</p>
    </LondonDecisionPage>
  );
}
