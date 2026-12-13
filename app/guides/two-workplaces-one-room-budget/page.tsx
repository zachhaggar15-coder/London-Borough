import Link from "next/link";
import CouplesClient from "@/components/CouplesClient";
import LondonDecisionPage, { londonDecisionMetadata } from "@/components/LondonDecisionPage";
import { gbp } from "@/lib/affordability";
import { commuteSourceLabel } from "@/lib/commute-details";
import { COMMUTE_EVIDENCE_DATE, londonExampleShortlist, rentEvidenceFor } from "@/lib/london-roadmap";

const title = "Two London workplaces, one room budget";
export const metadata = londonDecisionMetadata(title,
  "Test a £950 room budget with two 35-minute commutes to Marylebone and Bank, then adapt and share your own shortlist.",
  "/guides/two-workplaces-one-room-budget");

export default async function TwoWorkplaces() {
  const picks = await londonExampleShortlist();
  return (
    <LondonDecisionPage title={title} intro="Worked example: two flatsharers, one working near Marylebone and one near Bank. Each wants to spend up to £950 a month per room and commute no more than 35 minutes. This is a fictional example, not a rental availability check.">
      <section aria-labelledby="worked-results" className="mb-10 space-y-4">
        <h2 id="worked-results" className="text-xl font-semibold">What fits the example?</h2>
        {picks.length > 0 && (
          <ol className="grid gap-3 sm:grid-cols-3">
            {picks.map(({ area, rent, a, b }) => (
              <li key={area.id} className="rounded-lg border border-slate-800 bg-slate-900 p-4">
                <Link className="font-semibold text-emerald-300 underline" href={`/neighbourhoods/${area.id}`}>{area.name}</Link>
                <p className="mt-2">{gbp(rent)}/room per month, modelled</p>
                <p className="text-xs text-slate-400">Rent reviewed {rentEvidenceFor(area.id, "houseShareLowerEnd")?.checked}</p>
                <p className="mt-2 text-sm">Marylebone: about {a.minutes} min · {commuteSourceLabel(a.source)}</p>
                <p className="text-sm">Bank: about {b.minutes} min · {commuteSourceLabel(b.source)}</p>
              </li>
            ))}
          </ol>
        )}
        {picks.length < 3 && (
          <p className="rounded-lg border border-amber-800 bg-slate-900 p-4">
            Only {picks.length} {picks.length === 1 ? "area meets" : "areas meet"} all three limits in this example.
            Try increasing just one person’s commute cap by five minutes in the finder, or raise just the rent budget. Re-check the address before booking a viewing.
          </p>
        )}
        <p className="text-sm text-slate-400">
          Commutes are neighbourhood-to-hub estimates, not an address-to-office plan. The London model was reviewed {COMMUTE_EVIDENCE_DATE}; a distance-modelled estimate is not a checked route. Room estimates are for one room, not a guarantee of two rooms in the same home.
        </p>
      </section>
      <h2 className="mb-4 text-xl font-semibold">Try the example, then change your limits</h2>
      <CouplesClient city="london" example />
    </LondonDecisionPage>
  );
}
