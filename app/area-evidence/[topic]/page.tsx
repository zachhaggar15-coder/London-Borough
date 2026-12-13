import Link from "next/link";
import { notFound } from "next/navigation";
import LondonDecisionPage,{londonDecisionMetadata} from "@/components/LondonDecisionPage";
import { AREA_REVIEW,EVIDENCE_TOPICS,HOUSING_SOURCE,HOUSING_COMPOSITION,ROOM_SNAPSHOTS,PARKS,FACILITIES,ACCESS_NOTES } from "@/lib/area-evidence";

type Props={params:Promise<{topic:string}>};
type Place={areaId:string;area:string;name:string;note:string;source:string};
const LINK="text-emerald-300 underline";
export function generateStaticParams(){return EVIDENCE_TOPICS.map(({id})=>({topic:id}));}
export const dynamicParams=false;
export async function generateMetadata({params}:Props){
  const {topic}=await params;const row=EVIDENCE_TOPICS.find(x=>x.id===topic);
  return row?londonDecisionMetadata(row.title,row.summary,`/area-evidence/${topic}`):{};
}
function Places({items}:{items:Place[]}){
  return <div className="grid gap-4 sm:grid-cols-2">{items.map(p=><article key={p.name} className="rounded-lg border border-slate-800 bg-slate-900 p-4">
    <h2 className="text-lg font-semibold">{p.name}</h2><p className="text-sm text-slate-400">{p.area}</p>
    <p className="my-2 text-sm">{p.note}</p><p className="text-xs text-slate-400">Source reviewed {AREA_REVIEW}.</p>
    <div className="mt-3 flex flex-wrap gap-3 text-sm"><a href={p.source} className={LINK}>Official place information</a><Link className={LINK} href={`/neighbourhoods/${p.areaId}`}>Area guide</Link></div>
  </article>)}</div>;
}
function Housing(){
  return <section className="space-y-4">
    <p className="text-sm">Published ONS percentages describe <strong>all London dwellings</strong>, occupied or unoccupied, not households or listings. 2021 refers to 21 March. The combined remainder is calculated from the other two rounded percentages and may be approximate.</p>
    <div className="overflow-x-auto"><table className="w-full min-w-[28rem] text-left text-sm"><thead><tr><th scope="col">Type</th><th scope="col">2011</th><th scope="col">2021</th><th scope="col">2021 count</th></tr></thead><tbody>
      {HOUSING_COMPOSITION.map(x=><tr key={x.label} className="border-b border-slate-800"><th scope="row" className="p-2">{x.label}</th><td>{x.v2011.toFixed(1)}%</td><td>{x.v2021.toFixed(1)}%</td><td>{x.count2021}</td></tr>)}
    </tbody></table></div>
    <p className="text-sm">The combined remainder includes detached and semi-detached dwellings and other types. It is not a claim about any particular borough, property on the market, or room availability.</p>
    <p className="text-sm"><a href={HOUSING_SOURCE} className={LINK}>ONS Census 2021 housing, Figure 2 and published commentary</a>. Source checked {AREA_REVIEW}.</p>
  </section>;
}
function RoomSnapshots(){
  return <section className="space-y-4">
    <p className="text-sm">Reported asking rents from one platform, not agreed rents or area-level forecasts. The sample sizes shown apply to the publication scope stated, not the Inner London average alone. There is no individual postcode estimate on this page.</p>
    <div className="grid gap-3 sm:grid-cols-2">{ROOM_SNAPSHOTS.map(r=><article key={r.period} className="rounded border border-slate-800 bg-slate-900 p-4">
      <h2 className="font-semibold">{r.area}: {r.period}</h2>
      <p className="my-2 text-lg">£{r.gbp.toLocaleString("en-GB")}/month, published average</p>
      <p className="text-sm">{r.sample} {r.scope}</p>
      <a href={r.link} className={LINK}>Read this release</a>
    </article>)}</div>
    <p className="text-sm">The London sample count is not the Inner London denominator. The platform revised its method in Q2 2026 and says it recalculated historic data. No cross-platform or postcode conclusion is calculated. Check what a listing includes before budgeting.</p>
  </section>;
}
export default async function AreaEvidencePage({params}:Props){
  const {topic}=await params;const row=EVIDENCE_TOPICS.find(x=>x.id===topic);
  if(!row)notFound();
  return <LondonDecisionPage title={row.title} intro={row.summary}>
    {topic==="parks-and-running"&&<Places items={PARKS}/>}
    {topic==="free-facilities"&&<><Places items={FACILITIES}/><p className="mt-4 text-sm"><a href="https://www.southwark.gov.uk/culture-and-sport/libraries/join-library" className={LINK}>Southwark’s free library card</a>{" · "}<a href="https://www.southwark.gov.uk/culture-and-sport/leisure-and-sport/sports-facilities-parks-and-open-spaces/outdoor-gyms" className={LINK}>The council’s free outdoor gym information</a>.</p></>}
    {topic==="walking-barriers"&&<><Places items={ACCESS_NOTES}/><p className="mt-4 text-sm">Barriers shown are specific to the cited segment. Kerbs, clutter, surfaces and works can change. If level access is essential, verify the complete route and chosen entrance in advance. <Link href="/travel/step-free" className={LINK}>Check transport access as well</Link>.</p></>}
    {topic==="housing-stock"&&<Housing/>}
    {topic==="room-rent-snapshots"&&<RoomSnapshots/>}
    <p className="mt-5"><Link href="/area-evidence" className={LINK}>View all source dates and coverage</Link></p>
  </LondonDecisionPage>;
}
