import Link from "next/link";
import {notFound} from "next/navigation";
import LondonDecisionPage,{londonDecisionMetadata} from "@/components/LondonDecisionPage";
import LocalPlanningTools from "@/components/LocalPlanningTools";
import {PLANNING_REVIEW,PLANNING_TOOLS} from "@/lib/planning-tools";

export function generateStaticParams(){return PLANNING_TOOLS.map(({id})=>({tool:id}));}
export const dynamicParams=false;
type Props={params:Promise<{tool:string}>};
export async function generateMetadata({params}:Props){
  const {tool}=await params;
  const found=PLANNING_TOOLS.find(i=>i.id===tool);
  return found?londonDecisionMetadata(found.title,found.summary,`/planning/${tool}`):{};
}
export default async function PlanningToolPage({params}:Props){
  const {tool}=await params;
  const entry=PLANNING_TOOLS.find(i=>i.id===tool);
  if(!entry)notFound();
  return <LondonDecisionPage title={entry.title} intro={entry.summary}>
    <LocalPlanningTools tool={entry.id}/>
    <p className="mt-5 text-sm text-slate-400">Tool and relevant source links reviewed <time dateTime={PLANNING_REVIEW}>{PLANNING_REVIEW}</time>. Figures you enter are not sent to analytics.</p>
    <p className="mt-5 text-sm"><Link className="text-emerald-300 underline" href="/planning">All London planning tools</Link></p>
  </LondonDecisionPage>;
}
