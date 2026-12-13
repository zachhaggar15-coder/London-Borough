"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { NEIGHBOURHOODS_BY_ID } from "@/lib/data/neighbourhoods";
import { RENT_MARKET_REVIEW_AS_OF } from "@/lib/data/rent-market";
import { selectedRentGbp } from "@/lib/rent";
import { breakEven, moveInCash, nextMonthlyReview, reviewCalendar, workdayCosts, type PlanningTool } from "@/lib/planning-tools";

const FIELD="mt-1 block min-h-11 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-base";
const BUTTON="min-h-11 rounded border border-slate-600 px-3 py-2 text-sm text-emerald-200";
const money=new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"});
const GBP=(n:number)=>money.format(n);
const parse=(value:string)=>{const n=Number(value);return Number.isFinite(n)&&n>=0?Math.min(n,100000):0;};
type Values = Record<string,string>;

function useLocalJson<T>(key:string,initial:T) {
  const raw=useSyncExternalStore(
    (callback)=>{
      const sync=(event:StorageEvent)=>{if(event.key===key || event.key===null)callback();};
      window.addEventListener("storage",sync);
      window.addEventListener(key,callback);
      return ()=>{window.removeEventListener("storage",sync);window.removeEventListener(key,callback);};
    },
    ()=>{try{return localStorage.getItem(key);}catch{return null;}},
    ()=>null,
  );
  const [failure,setFailure]=useState(false);
  let value=initial;
  if(raw){try{value=JSON.parse(raw) as T;}catch{/* bad local state is ignored */}}
  function save(next:T|null) {
    try {
      if(next===null)localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify(next));
      setFailure(false);
      window.dispatchEvent(new Event(key));
    } catch {setFailure(true);}
  }
  return {value,save,failure};
}
function download(filename:string,data:string,type:string){
  const blob=new Blob([data],{type});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;link.download=filename;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function Panel({children}:{children:ReactNode}) {
  return <div className="space-y-4 rounded-lg border border-slate-800 bg-slate-900 p-4 sm:p-5">{children}</div>;
}
function NumberField({title,value,onChange,max=100000,step="0.01"}:{title:string;value:string;onChange:(v:string)=>void;max?:number;step?:string}){
  return <label className="block text-sm">{title}<input className={FIELD} type="number" inputMode={step==="1"?"numeric":"decimal"} min="0" max={max} step={step} value={value} onChange={e=>onChange(e.target.value)}/></label>;
}
function fields(rows:[string,string][],v:Values,set:(key:string,value:string)=>void){
  return rows.map(([key,label])=><NumberField key={key} title={label} value={v[key]??""} onChange={n=>set(key,n)}/>);
}
function Result({children}:{children:ReactNode}){
  return <output className="block rounded-md border border-emerald-800 bg-slate-950 p-4 text-sm" aria-live="polite">{children}</output>;
}
function Workdays(){
  const [daily,setDaily]=useState("");const [weeks,setWeeks]=useState("46");const [cap,setCap]=useState("");
  return <Panel>
    <NumberField title="What you would actually pay per office day, return (£)" value={daily} onChange={setDaily}/>
    <NumberField title="Office-travel weeks a year (46 is an editable assumption)" value={weeks} onChange={setWeeks} max={52} step="1"/>
    <NumberField title="Applicable weekly cap (£, leave blank if unsure)" value={cap} onChange={setCap}/>
    {daily!=="" && weeks!=="" && <Result><table className="w-full text-left"><thead><tr><th>Days</th><th>Per week</th><th>Typical month</th><th>Per year</th></tr></thead><tbody>
      {workdayCosts(parse(daily),parse(weeks),cap===""?null:parse(cap)).map(r=><tr key={r.days}><th className="py-2">{r.days}</th><td>{GBP(r.weekly)}</td><td>{GBP(r.monthly)}</td><td>{GBP(r.annual)}</td></tr>)}
    </tbody></table></Result>}
    <p className="text-sm text-slate-300">Monthly is yearly ÷ 12. Caps depend on route, payment method and qualifying journeys. The calculation assumes identical office days and omits weekend/other trips. <a className="underline" href="https://tfl.gov.uk/fares/find-fares/tube-and-rail-fares">Check TfL fare rules</a> before supplying a cap.</p>
  </Panel>;
}
function MoveIn(){
  const [v,setV]=useState<Values>({}); const set=(key:string,value:string)=>setV(o=>({...o,[key]:value}));
  return <Panel>
    <div className="grid gap-3 sm:grid-cols-2">{fields([["rent","Rent still due before move-in (£)"],["deposit","Tenancy deposit still due (£)"],["moving","Transport/removals (£)"],["other","Other confirmed amounts (£)"],["buffer","Cash buffer (£)"]],v,set)}</div>
    <Result>Total still needed: <strong>{GBP(moveInCash({rentDue:parse(v.rent??""),depositDue:parse(v.deposit??""),moving:parse(v.moving??""),other:parse(v.other??""),buffer:parse(v.buffer??"")}))}</strong></Result>
    <p className="text-sm text-slate-300">Enter only unpaid amounts. If a holding deposit is already being credited, ask for the balance and do not count it twice. Do not subtract a deposit refund until it actually arrives. This tool does not calculate legal caps or tell you a charge is permitted. <a className="text-emerald-300 underline" href="https://www.gov.uk/guidance/tenant-fees-act-2019-guidance-for-tenants">Read current GOV.UK guidance for England</a>.</p>
  </Panel>;
}
function BreakEven(){
  const [v,setV]=useState<Values>({}); const set=(key:string,value:string)=>setV(o=>({...o,[key]:value})); const usable=["a","b","at","bt"].every(k=>(v[k]??"").trim()!=="");
  const r=breakEven(parse(v.a??""),parse(v.at??""),parse(v.b??""),parse(v.bt??""));
  return <Panel>
    <div className="grid gap-3 sm:grid-cols-2">{fields([["a","Flat A: rent and bills per month (£)"],["b","Flat B: rent and bills per month (£)"],["at","Flat A: travel per month (£)"],["bt","Flat B: travel per month (£)"]],v,set)}</div>
    {usable && <Result><p>A: {GBP(r.totalA)}. B: {GBP(r.totalB)}. {r.cheaper==="tie"?"Same monthly cost.":`Option ${r.cheaper} is ${GBP(r.gap)} cheaper per month.`}</p>
      <p className="mt-2">{r.commuteCeilingA<0?"A already costs more than B even with free travel.":`A can spend up to ${GBP(r.commuteCeilingA)} on monthly travel before it costs more than B.`}</p></Result>}
    <Link href="/planning/office-travel" className="text-sm text-emerald-300 underline">Turn office days into a monthly travel estimate</Link>
  </Panel>;
}
const CAMPUS=[
  {id:"strand",name:"King’s College London: Strand",place:"Strand Campus",link:"https://www.kcl.ac.uk/visit/strand-campus"},
  {id:"bloomsbury",name:"UCL: Bloomsbury",place:"Wilkins Building / Main Quad",link:"https://www.ucl.ac.uk/estates/ucl-venues/conference-and-venue-hire/wilkins-building-and-main-quad"},
];
function Campus(){
  const [id,setId]=useState("strand");const [v,setV]=useState<Values>({});const set=(key:string,value:string)=>setV(o=>({...o,[key]:value}));const campus=CAMPUS.find(c=>c.id===id)!;
  const cost=["rent","bills","travel","other"].reduce((a,k)=>a+Math.max(0,parse(v[k]??"")),0);const remain=parse(v.available??"")-cost;
  return <Panel>
    <label className="block text-sm">Campus to check<select className={FIELD} value={id} onChange={e=>setId(e.target.value)}>{CAMPUS.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <p className="text-sm">Start from the <a className="text-emerald-300 underline" href={campus.link}>{campus.place} directions</a>, then price the address-to-campus journey. Some courses use a different campus.</p>
    <div className="grid gap-3 sm:grid-cols-2">{fields([["available","Available cash per month (£)"],["rent","Room rent per month (£)"],["bills","Bills not in rent per month (£)"],["travel","Actual campus travel per month (£)"],["other","Food and other commitments per month (£)"]],v,set)}</div>
    {v.available && <Result>Monthly costs entered: <strong>{GBP(cost)}</strong>. {remain<0? `Short by ${GBP(Math.abs(remain))}`:`Left after those costs: ${GBP(remain)}`}.</Result>}
    <p className="text-sm">Check <a className="text-emerald-300 underline" href="https://tfl.gov.uk/how-to-pay/discounts-and-photocards/18-plus-student-oyster-photocard">TfL student eligibility and what it discounts</a>. No concession is applied automatically.</p>
  </Panel>;
}
const EMPTY_NOTES=["","",""];
function Notes(){
  const storage=useLocalJson<string[]>("wil-private-notes-v1",EMPTY_NOTES);
  const notes=Array.isArray(storage.value)?EMPTY_NOTES.map((_,i)=>typeof storage.value[i]==="string"?storage.value[i]:""):EMPTY_NOTES;
  const [draft,setDraft]=useState<Record<number,string>>({});
  const current=notes.map((n,i)=>draft[i]??n);
  return <Panel>
    <p className="text-sm">Your notes are only saved if you choose to save on this device. This is not encrypted storage; keep bank details, ID and messages from agents out of it, especially on a shared device.</p>
    {current.map((value,i)=><label className="block text-sm" key={i}>Viewing {i+1} notes<textarea value={value} maxLength={3000} className={FIELD+" py-2"} rows={4} onChange={e=>setDraft(old=>({...old,[i]:e.target.value}))}/></label>)}
    <div className="flex flex-wrap gap-2"><button className={BUTTON} type="button" onClick={()=>storage.save(current)}>Save notes on this device</button><button className={BUTTON} type="button" onClick={()=>download("viewing-notes.json",JSON.stringify(current,null,2),"application/json")}>Download private notes</button><button className={BUTTON} type="button" onClick={()=>{storage.save(null);setDraft({});}}>Clear all notes</button></div>
    <p role="status" className="text-sm text-slate-300">{storage.failure?"Saving is unavailable in this browser. You can still download a copy.":rawNotesStatus(notes)}</p>
  </Panel>;
}
const rawNotesStatus=(notes:string[])=>notes.some(Boolean)?"A saved version exists in this browser.":"No notes saved in this browser.";

function Flats(){
  const storage=useLocalJson<Values>("wil-compare-flats-v1",{});
  const [draft,setDraft]=useState<Values>({});
  const v={...storage.value,...draft};
  const set=(key:string,value:string)=>setDraft(o=>({...o,[key]:value}));
  const inputs=(p:string)=>fields([[p+"r","Rent (£/month)"],[p+"b","Bills not in rent (£/month)"],[p+"t","Travel (£/month)"],[p+"m","One-way travel time (minutes)"]],v,set);
  const n=(k:string)=>parse(v[k]??"");
  const totals=breakEven(n("ar")+n("ab"),n("at"),n("br")+n("bb"),n("bt"));
  const timeReady=(v.am??"")!==""&&(v.bm??"")!=="";
  return <Panel>
    <p className="text-sm">Use the actual prices you’ve been quoted. No names, addresses, listing links or contact details are needed. Only enter bills you pay separately.</p>
    <div className="grid gap-4 sm:grid-cols-2"><fieldset className="space-y-3"><legend className="font-semibold">Flat A</legend>{inputs("a")}</fieldset><fieldset className="space-y-3"><legend className="font-semibold">Flat B</legend>{inputs("b")}</fieldset></div>
    {["ar","ab","at","br","bb","bt"].every(key=>(v[key]??"")!=="") && <Result>A: {GBP(totals.totalA)}/month · B: {GBP(totals.totalB)}/month. {totals.cheaper==="tie"?"Costs tie.":`Flat ${totals.cheaper} costs ${GBP(totals.gap)} less.`} {timeReady&&(n("am")===n("bm")?"Commute time ties.":`Flat ${n("am")<n("bm")?"A":"B"} is ${Math.abs(n("am")-n("bm"))} minutes faster each way.`)}</Result>}
    <div className="flex flex-wrap gap-2"><button className={BUTTON} type="button" onClick={()=>storage.save(v)}>Save comparison on this device</button><button className={BUTTON} type="button" onClick={()=>{storage.save(null);setDraft({});}}>Clear both flats</button></div>
    <p role="status" className="text-sm">{storage.failure?"This browser did not allow saving.":Object.keys(storage.value).length?"A comparison is saved in this browser.":"No comparison saved."}</p>
  </Panel>;
}

type Review={date:string; sourceDate:string; roomModel:Record<string,number>};
function Review(){
  const storage=useLocalJson<Review|null>("wil-monthly-review-v1",null);
  const saved=useLocalJson<string[]>("where-in-london-shortlist",[]);
  const ids=Array.isArray(saved.value)?[...new Set(saved.value)].filter((id)=>Object.hasOwn(NEIGHBOURHOODS_BY_ID,id)).slice(0,4):[];
  const estimates=Object.fromEntries(ids.map(id=>[id,selectedRentGbp(NEIGHBOURHOODS_BY_ID[id],"houseShareLowerEnd")]));
  const review=storage.value?.date;
  const hasOlderSource=Boolean(storage.value?.sourceDate && storage.value.sourceDate!==RENT_MARKET_REVIEW_AS_OF);
  const due=review!=null && review<=new Date().toISOString().slice(0,10);
  function reminder(){
    if(!review)return;
    const content=reviewCalendar(review,new Date(),crypto.randomUUID());
    if(content)download("where-in-london-monthly-review.ics",content,"text/calendar;charset=utf-8");
  }
  return <Panel>
    <p className="text-sm">The saved-area list is stored by the finder on this device. An opt-in here records the next review date in this browser. It does not send email or push notifications. For reminders while the site is closed, download the calendar item and import it yourself.</p>
    <p><Link href="/#finder" className="text-emerald-300 underline">Open your saved areas in the finder</Link>{" · "}<Link href="/area-evidence" className="text-emerald-300 underline">Check source dates before reviewing</Link></p>
    {review && <>
      <Result>{due?"Your saved-area review is due.":"Next on-device review:"} {review}</Result>
      {ids.length>0?<ul className="space-y-2">{ids.map(id=>{
        const older=storage.value?.roomModel?.[id];
        return <li key={id} className="text-sm"><Link className="text-emerald-300 underline" href={`/neighbourhoods/${id}`}>{NEIGHBOURHOODS_BY_ID[id].name}</Link>: {GBP(estimates[id])}/month modelled lower-band room.{" "}{hasOlderSource&&older!=null?`Previous saved model: ${GBP(older)}/month (${storage.value?.sourceDate}).`:""}</li>;
      })}</ul>:<p className="text-sm">There are no areas saved in this browser yet.</p>}
      <p className="text-xs text-slate-400">Current room model reviewed {RENT_MARKET_REVIEW_AS_OF}. {hasOlderSource?"A source date has changed since the last saved review. Model changes are not proof that asking prices moved.":"No new room-model revision to compare from your last saved review."}</p>
    </>}
    <div className="flex flex-wrap gap-2"><button className={BUTTON} type="button" onClick={()=>storage.save({date:nextMonthlyReview(new Date()),sourceDate:RENT_MARKET_REVIEW_AS_OF,roomModel:estimates})}>{review?"Mark reviewed and set next month":"Opt into a monthly review"}</button>
      {review&&<><button type="button" className={BUTTON} onClick={reminder}>Download recurring calendar reminder</button><button type="button" className={BUTTON} onClick={()=>storage.save(null)}>Turn off on-device review</button></>}</div>
    {review&&<p className="text-xs text-slate-400">If you import a reminder, manage or remove the calendar copy in your calendar app. It contains no saved-area names.</p>}
    {storage.failure&&<p role="status" className="text-sm text-amber-200">This browser did not allow the review date to be saved.</p>}
  </Panel>;
}

export default function LocalPlanningTools({tool}:{tool:PlanningTool}){
  switch(tool){
    case "office-travel":return <Workdays/>;
    case "moving-cash":return <MoveIn/>;
    case "rent-travel-break-even":return <BreakEven/>;
    case "campus-budget":return <Campus/>;
    case "viewing-notes":return <Notes/>;
    case "compare-flats":return <Flats/>;
    case "saved-area-review":return <Review/>;
  }
}
