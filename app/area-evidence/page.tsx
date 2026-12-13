import Link from "next/link";
import LondonDecisionPage,{londonDecisionMetadata} from "@/components/LondonDecisionPage";
import {AREA_REVIEW,EVIDENCE_TOPICS,FRESHNESS_ROWS} from "@/lib/area-evidence";
const title="London data freshness and coverage";
export const metadata=londonDecisionMetadata(title,"Check what is modelled, historical, or live before relying on London rent, journey and housing data.","/area-evidence");
export default function EvidenceHome(){
  return <LondonDecisionPage title={title} intro="Before using a shortlist, see when its inputs were collected and what they include. A recent check of a source link is not the date of the measurements.">
    <section className="grid gap-3 sm:grid-cols-2" aria-label="Data freshness and scope">
      {FRESHNESS_ROWS.map(r=><article key={r.title} className="rounded border border-slate-800 bg-slate-900 p-4">
        <h2 className="font-semibold">{r.title}</h2>
        <p className="mt-1 text-sm text-emerald-200">{r.date?<time dateTime={r.date}>{r.period}</time>:r.period}</p>
        <p className="my-2 text-sm">{r.scope}</p>
        {r.live?<a className="text-emerald-300 underline" href={r.href}>Open operator information</a>:<Link className="text-emerald-300 underline" href={r.href}>Read the dataset notes</Link>}
      </article>)}
    </section>
    <h2 className="mt-7 text-xl font-semibold">Area evidence pilots</h2>
    <ul className="mt-3 space-y-2">{EVIDENCE_TOPICS.map(t=><li key={t.id}><Link className="text-emerald-300 underline" href={`/area-evidence/${t.id}`}>{t.title}</Link></li>)}</ul>
    <p className="mt-5 text-sm">Dashboard editorial review: {AREA_REVIEW}. <Link href="/planning/saved-area-review" className="text-emerald-300 underline">Set an optional saved-area review on your device</Link>.</p>
  </LondonDecisionPage>;
}
