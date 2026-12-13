"use client";

import { useMemo,useState } from "react";
import Link from "next/link";
import { JOURNEY_SOURCES,NIGHT_OPTIONS,TUBE_ALTERNATIVES,rankThreeLegs, type TravelTool } from "@/lib/travel-lab";
import { scoreAll } from "@/lib/scoring";
import { NEIGHBOURHOODS_BY_ID } from "@/lib/data/neighbourhoods";
import { DESTINATIONS_BY_ID } from "@/lib/data/destinations";
import { rentBasisLabel } from "@/lib/rent";
import type { UserQuery } from "@/lib/types";

const FIELD="mt-1 block min-h-11 w-full rounded border border-slate-700 bg-slate-950 px-3 text-base";
const LINK="text-emerald-300 underline underline-offset-2";
function Source({href,children}:{href:string;children:React.ReactNode}){return <a className={LINK} href={href}>{children}</a>;}
function Box({children}:{children:React.ReactNode}){return <section className="space-y-3 rounded-lg border border-slate-800 bg-slate-900 p-4">{children}</section>;}
function NumberField({label,value,change,max=240}:{label:string;value:string;change:(v:string)=>void;max?:number}){
  return <label className="block text-sm">{label}<input className={FIELD} type="number" min="0" max={max} step="1" inputMode="numeric" value={value} onChange={e=>change(e.target.value)}/></label>;
}
function Checklist({items}:{items:string[]}){
  return <ul className="space-y-2">{items.map(item=><li key={item}><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox"/>{item}</label></li>)}</ul>;
}
function StepFree(){
  return <Box>
    <h2 className="text-xl font-semibold">Check every part, not just the station symbol</h2>
    <Checklist items={["I checked the entrance I plan to use, not just the station’s name.", "Both termini and every interchange meet the access I need.", "I checked whether access is street-to-platform or street-to-train, and whether a ramp or assistance is needed.", "I checked current lifts and engineering works in TfL Go shortly before leaving.", "I have a usable backup, including the route from the exit to the actual destination."]}/>
    <p className="text-sm">Start with the <Source href={JOURNEY_SOURCES.stepFree}>step-free map and its key</Source> and the <Source href={JOURNEY_SOURCES.tflGo}>TfL Go step-free guide</Source>. Choose the right step-free setting for your needs. Lift status can change and this site does not provide an accessibility clearance.</p>
    <div className="rounded border border-slate-700 p-3 text-sm">
      <h3 className="font-semibold">Worked check: London Bridge towards Bond Street on the Jubilee</h3>
      <p>TfL’s guide directs Jubilee passengers needing step-free access at London Bridge to the Borough High Street entrance. TfL lists mini ramps for the Jubilee platforms at Bond Street. Ask about boarding at both ends, verify lifts in TfL Go and check the street route; these station notes do not guarantee the entire journey is step-free.</p>
      <Source href="https://tfl.gov.uk/help-with-travel/accessible-and-step-free-travel/ramps-at-stations">TfL station ramps and boarding guidance</Source>
    </div>
    <p className="text-sm"><Source href={JOURNEY_SOURCES.planner}>Plan a dated TfL journey</Source> and follow operator advice if a lift is unavailable.</p>
  </Box>;
}
function Late(){
  const [night,setNight]=useState("weekend");
  return <Box>
    <label className="block text-sm">When does your shift finish?<select className={FIELD} value={night} onChange={e=>setNight(e.target.value)}><option value="weekend">Friday or Saturday night</option><option value="other">Another night</option></select></label>
    {NIGHT_OPTIONS.filter(o=>o.when==="check-date"||night==="weekend").map(o=><article key={o.name} className="rounded border border-slate-700 p-3">
      <h2 className="font-semibold">{o.name}: {o.type}</h2><p className="text-sm text-slate-300">{o.notes}</p>
      <Source href={o.link}>Open the operator’s timetable or map</Source>
    </article>)}
    <p className="text-sm">A route listed here is a checked example, not a guarantee of a departure when your shift ends. For times after midnight, select the actual calendar date and check your stop. Plan your walk from the arrival stop and a fallback separately.</p>
  </Box>;
}
function Cycle(){
  const [v,setV]=useState(["","","",""]);
  const set=(index:number,value:string)=>setV(old=>old.map((x,i)=>i===index?value:x));
  const complete=v.every(x=>x!==""&&Number(x)>=0&&Number(x)<=240);
  return <Box>
    <p className="text-sm">Use <Source href={JOURNEY_SOURCES.cycle}>TfL cycling routes</Source> to compare two options. Enter your own ride and parking/walking minutes; this tool does not calculate a route or assume cycle parking is available.</p>
    <div className="grid gap-3 sm:grid-cols-2">{["A ride minutes","A locking and walking minutes","B ride minutes","B locking and walking minutes"].map((label,i)=><NumberField key={label} label={label} value={v[i]} change={s=>set(i,s)}/>)}</div>
    {complete && <output className="block text-emerald-200" aria-live="polite">Option A: {Number(v[0])+Number(v[1])} minutes. Option B: {Number(v[2])+Number(v[3])} minutes including parking/walking.</output>}
    <h2 className="text-lg font-semibold">Check parking at both ends</h2>
    <Checklist items={["I can reach the home storage with my bike: doors, stairs and access hours checked.","I verified destination visitor or resident eligibility and opening hours.","I checked whether I can secure the frame to an immovable stand.","I have a backup if the racks are full and know the battery-charging rules if using an e-bike."]}/>
    <p className="text-sm"><Source href={JOURNEY_SOURCES.parking}>TfL cycle parking options</Source>. Parking shown by a provider is not a reservation.</p>
  </Box>;
}
const TRIP_LABELS=["Workplace A","Workplace B","School or childcare"];
function Family(){
  const [limits,setLimits]=useState(["40","40","20"]);
  const [rows,setRows]=useState([["","",""],["","",""],["","",""]]);
  const [labels,setLabels]=useState(["","",""]);
  const cap = limits.map(v=>v===""?NaN:Number(v)) as [number,number,number];
  const rank=rankThreeLegs(rows.map((r,i)=>({id:String(i),minutes:r.map(v=>v===""?NaN:Number(v)) as [number,number,number]})),cap);
  return <Box>
    <p className="text-sm">Measure morning door-to-door travel for each home and all three trips. Use labels you’re comfortable keeping onscreen; entries are not saved or sent. The third trip is a separate destination, not a routing result calculated with your child’s address. If drop-off and work are in a single chain, enter the complete chained travel time for the affected workplace.</p>
    <fieldset className="grid gap-3 sm:grid-cols-3"><legend className="font-semibold">Maximum minutes</legend>{TRIP_LABELS.map((n,i)=><NumberField key={n} label={n+" maximum"} value={limits[i]} change={v=>setLimits(o=>o.map((x,j)=>j===i?v:x))}/>)}</fieldset>
    {rows.map((r,i)=><fieldset key={i} className="grid gap-3 rounded border border-slate-700 p-3 sm:grid-cols-3"><legend>Home option {i+1}</legend>
      <label className="block text-sm sm:col-span-3">Optional label<input maxLength={60} className={FIELD} value={labels[i]} onChange={e=>setLabels(o=>o.map((x,j)=>j===i?e.target.value:x))}/></label>
      {TRIP_LABELS.map((n,j)=><NumberField key={n} label={n+" minutes"} value={r[j]} change={v=>setRows(old=>old.map((row,k)=>k!==i?row:row.map((x,m)=>m===j?v:x)))}/>)}
    </fieldset>)}
    <ol className="space-y-2" aria-live="polite">{rank.map(r=><li key={r.id} className="text-sm"><strong>{labels[Number(r.id)]||`Home option ${Number(r.id)+1}`}</strong>: {r.strict?"Fits all three limits.":TRIP_LABELS.map((n,i)=>r.over[i]?`${n} +${r.over[i]} min`:"").filter(Boolean).join("; ")}{" "}{r.minutes.join(" / ")} minutes.</li>)}</ol>
    <p className="text-xs text-slate-400">All-limit matches first, then lowest worst share of a travel cap, then shortest total. Missing trips do not rank.</p>
    <p className="text-sm"><Source href={JOURNEY_SOURCES.ofsted}>Find schools and registered childcare</Source>{" · "}<Source href={JOURNEY_SOURCES.admissions}>Check admissions with your council</Source>. A short journey does not imply an available place.</p>
  </Box>;
}
type SensitivitySample={destination:"marylebone"|"bank";times:Record<string,number>};
function Sensitivity({samples}:{samples:SensitivitySample[]}){
  const [destination,setDestination]=useState<SensitivitySample["destination"]>("marylebone");
  const [change,setChange]=useState("budget");
  const example=samples.find(s=>s.destination===destination)!;
  const areas=useMemo(()=>Object.keys(example.times).map(id=>NEIGHBOURHOODS_BY_ID[id]),[example]);
  const query:UserQuery={destination:DESTINATIONS_BY_ID[destination],maxCommuteMinutes:35,monthlyRentBudgetGbp:950,annualSalaryGbp:null,rentBasis:"houseShareLowerEnd",rentBudgetShareOfTakeHome:0.35,personality:"balanced",lifestyleWeights:{}};
  const next={...query,...(change==="budget"?{monthlyRentBudgetGbp:1050}:{maxCommuteMinutes:45})};
  const before=scoreAll(areas,example.times,query).filter(r=>!r.isExcluded);
  const after=scoreAll(areas,example.times,next).filter(r=>!r.isExcluded);
  return <Box>
    <p className="text-sm">Uses the same scoring engine as the main finder, on a small set with reviewed static journey times. Everything starts at £950 per room and a 35-minute commute. Housing type: {rentBasisLabel(query.rentBasis)}.</p>
    <div className="grid gap-3 sm:grid-cols-2"><label>Public example destination<select className={FIELD} value={destination} onChange={e=>setDestination(e.target.value as SensitivitySample["destination"])}><option value="marylebone">Marylebone</option><option value="bank">Bank</option></select></label>
    <label>Change one assumption<select className={FIELD} value={change} onChange={e=>setChange(e.target.value)}><option value="budget">£100 higher room budget</option><option value="commute">10 minutes longer commute cap</option></select></label></div>
    <div className="grid gap-4 sm:grid-cols-2">{([["Before",before],["After",after]] as const).map(([title,results])=><section key={title}><h2 className="font-semibold">{title}: {results.length} inside commute cap</h2><ol className="list-decimal pl-5 text-sm">{results.slice(0,5).map(r=><li key={r.neighbourhood.id}>{r.neighbourhood.name} · {(r.matchScore*10).toFixed(1)}/10 · approx. {r.commuteMinutes} min</li>)}</ol></section>)}</div>
    <p className="text-sm">The main finder grades rent rather than automatically removing every above-budget area; the commute cap excludes longer routes. Identical ranks are a legitimate result. Scores are model outputs, not a route or viewing recommendation.</p>
    <Link className={LINK} href="/methodology">Read the scoring and data methodology</Link>
  </Box>;
}
function Alternatives(){
  const [mode,setMode]=useState("bus");
  return <Box>
    <label className="block text-sm">Show<select className={FIELD} value={mode} onChange={e=>setMode(e.target.value)}><option value="bus">Bus only</option><option value="any">Any listed route without the Tube</option></select></label>
    {TUBE_ALTERNATIVES.filter(r=>mode==="any"||r.mode==="bus").map(r=><article key={r.name} className="rounded border border-slate-700 p-3"><h2 className="font-semibold">{r.name}</h2><p className="text-sm">{r.detail}</p><Source href={r.url}>Check the operator’s current route</Source></article>)}
    <p className="text-sm">These are route examples, not personalised travel times. Check whether any walking link is suitable for you.</p>
  </Box>;
}
const TOWNS=[
  {name:"Woking",url:"https://www.southwesternrailway.com/train-times/woking-to-london-waterloo",question:"Check direct morning and late-evening services separately."},
  {name:"Walton-on-Thames",url:"https://www.southwesternrailway.com/train-times/walton-on-thames-to-london-waterloo",question:"Time the station access from the exact property; use the correct station rather than the town name."},
  {name:"Weybridge",url:"https://www.southwesternrailway.com/train-times/weybridge-to-london-waterloo",question:"Check stopping patterns and which route is used on the service you would take."},
];
function Waterloo(){
  return <Box>
    <p className="text-sm">An operator timetable pilot, not a list of places that beat London rents. The station-to-station service is only one part of the trip.</p>
    {TOWNS.map(t=><article key={t.name} className="rounded border border-slate-700 p-3"><h2 className="font-semibold">{t.name} → London Waterloo</h2><p className="text-sm">{t.question}</p><Source href={t.url}>Official train details and fares</Source></article>)}
    <p className="text-sm"><Source href={JOURNEY_SOURCES.swr}>Check the rail timetable and planned works</Source>, then use the <Link className={LINK} href="/planning/office-travel">office-days calculator</Link> and <Link className={LINK} href="/planning/rent-travel-break-even">rent/travel break-even</Link> with your own prices. This pilot does not estimate local rents, fares or live seat availability.</p>
  </Box>;
}
export default function TravelLab({tool,samples}:{tool:TravelTool;samples:SensitivitySample[]}){
  switch(tool){
    case "step-free":return <StepFree/>;
    case "late-shift":return <Late/>;
    case "cycling":return <Cycle/>;
    case "three-destinations":return <Family/>;
    case "ranking-sensitivity":return <Sensitivity samples={samples}/>;
    case "tube-alternatives":return <Alternatives/>;
    case "waterloo-commuter-towns":return <Waterloo/>;
  }
}
