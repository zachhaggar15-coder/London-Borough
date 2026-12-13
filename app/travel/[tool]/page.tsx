import Link from "next/link";
import {notFound} from "next/navigation";
import TravelLab from "@/components/TravelLab";
import LondonDecisionPage,{londonDecisionMetadata} from "@/components/LondonDecisionPage";
import {STATIC_COMMUTE_TIMES} from "@/lib/commute";
import {COMMUTE_MODEL_REVIEW_AS_OF} from "@/lib/commute-details";
import {TRAVEL_TOOLS,TRAVEL_REVIEW} from "@/lib/travel-lab";

type Props={params:Promise<{tool:string}>};
const SAMPLE_AREAS=["camden","islington","brixton","bermondsey","wimbledon","putney","greenwich","stratford"];
const SAMPLE_DESTINATIONS=["marylebone","bank"] as const;
export const dynamicParams=false;
export function generateStaticParams(){return TRAVEL_TOOLS.map(({id})=>({tool:id}));}
export async function generateMetadata({params}:Props){
  const {tool}=await params;
  const entry=TRAVEL_TOOLS.find(x=>x.id===tool);
  return entry?londonDecisionMetadata(entry.title,entry.summary,`/travel/${tool}`):{};
}
export default async function TravelToolPage({params}:Props){
  const {tool}=await params;
  const entry=TRAVEL_TOOLS.find(x=>x.id===tool);
  if(!entry)notFound();
  const samples=entry.id==="ranking-sensitivity"?SAMPLE_DESTINATIONS.map(destination=>({
    destination,times:Object.fromEntries(SAMPLE_AREAS.flatMap(id=>{
      const time=STATIC_COMMUTE_TIMES[id]?.[destination];
      return time==null?[]:[[id,time]];
    })),
  })):[];
  return <LondonDecisionPage title={entry.title} intro={entry.summary}>
    <TravelLab tool={entry.id} samples={samples}/>
    <p className="mt-4 text-sm text-slate-400">{entry.id==="ranking-sensitivity"?`Example uses London commute model reviewed ${COMMUTE_MODEL_REVIEW_AS_OF}. `:""}Source links checked <time dateTime={TRAVEL_REVIEW}>{TRAVEL_REVIEW}</time>. Confirm operator information for the exact day and journey.</p>
    <p className="mt-4"><Link href="/planning" className="text-sm text-emerald-300 underline">Browse all London planning tools</Link></p>
  </LondonDecisionPage>;
}
