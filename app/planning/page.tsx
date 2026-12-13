import Link from "next/link";
import LondonDecisionPage,{londonDecisionMetadata} from "@/components/LondonDecisionPage";
import {PLANNING_TOOLS} from "@/lib/planning-tools";
import {TRAVEL_TOOLS} from "@/lib/travel-lab";
import {EVIDENCE_TOPICS} from "@/lib/area-evidence";
const title="London planning tools for choosing where to live";
export const metadata=londonDecisionMetadata(title,"Plan commute costs, compare real flats privately, check routes and see what the area evidence actually covers.","/planning");
const sections=[
  {title:"Budgets, viewings and saved areas",path:"/planning",tools:PLANNING_TOOLS},
  {title:"Commutes and journey constraints",path:"/travel",tools:TRAVEL_TOOLS},
  {title:"Area evidence pilots",path:"/area-evidence",tools:EVIDENCE_TOPICS},
];
export default function PlanningHome(){
  return <LondonDecisionPage title={title} intro="Choose one practical question before shortlisting. Tools that take personal figures keep those inputs on the page or, when you choose save, on this device.">
    {sections.map(s=><section key={s.path} className="mb-8"><h2 className="mb-3 text-xl font-semibold">{s.title}</h2><ul className="grid gap-3 sm:grid-cols-2">{s.tools.map(t=><li className="rounded border border-slate-800 bg-slate-900 p-4" key={t.id}><Link className="font-semibold text-emerald-300 underline" href={`${s.path}/${t.id}`}>{t.title}</Link><p className="mt-1 text-sm text-slate-300">{t.summary}</p></li>)}</ul></section>)}
    <Link className="text-emerald-300 underline" href="/area-evidence">See the dates and coverage behind the data</Link>
  </LondonDecisionPage>;
}
