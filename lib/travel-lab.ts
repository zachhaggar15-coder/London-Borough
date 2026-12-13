export const TRAVEL_REVIEW = "2026-12-13";

export const TRAVEL_TOOLS = [
  {id:"step-free",title:"Plan a step-free London journey",summary:"Check the whole journey: entrances, lifts, platforms, train boarding and your fallback."},
  {id:"late-shift",title:"London journeys after a late shift",summary:"Check a Night Tube or night-bus example by type of night, then verify the date and stop."},
  {id:"cycling",title:"Compare a cycling commute and secure bike parking",summary:"Record two door-to-desk cycle options, including parking and access at both ends."},
  {id:"three-destinations",title:"Two jobs and a school or childcare drop-off",summary:"Compare candidate homes against three limits without sending any destination or family information."},
  {id:"ranking-sensitivity",title:"Why a London shortlist changes when a filter moves",summary:"Compare the same neighbourhoods under one changed assumption instead of treating a score as a verdict."},
  {id:"tube-alternatives",title:"Bus-first London journeys and Tube alternatives",summary:"See checked stop-to-stop routes without the Underground and verify an actual journey time separately."},
  {id:"waterloo-commuter-towns",title:"Commuter town pilot: rail journeys into Waterloo",summary:"Compare three station catchments on South Western Railway corridors with current operator timetables."},
] as const;
export type TravelTool = typeof TRAVEL_TOOLS[number]["id"];

export const JOURNEY_SOURCES={
  stepFree:"https://content.tfl.gov.uk/step-free-tube-guide-map.pdf",
  tflGo:"https://tfl.gov.uk/plan-a-journey/using-tfl-go",
  planner:"https://tfl.gov.uk/plan-a-journey/",
  nightTube:"https://content.tfl.gov.uk/standard-night-tube-map.pdf",
  n63:"https://tfl.gov.uk/bus/timetable/N63/",
  bus63:"https://tfl.gov.uk/bus/timetable/63?direction=outbound&fromId=490000073N&intervalId=0&selectedDate=monthschooldays",
  bus453:"https://tfl.gov.uk/bus/route/453?direction=inbound",
  cycle:"https://tfl.gov.uk/modes/cycling/routes-and-maps",
  parking:"https://tfl.gov.uk/help-with-travel/ways-to-travel/cycle-parking",
  ofsted:"https://explore.ofsted.gov.uk/",
  admissions:"https://www.gov.uk/schools-admissions/how-to-apply",
  swr:"https://retailhub.southwesternrailway.com/plan-my-journey/timetables",
};

export const NIGHT_OPTIONS = [
  {name:"London Bridge to Bermondsey",type:"Night Tube",when:"weekend",notes:"Jubilee line Night Tube is shown on the Friday and Saturday night map. Confirm any planned closures first.",link:JOURNEY_SOURCES.nightTube},
  {name:"Elephant & Castle to King’s Cross",type:"Night bus N63",when:"check-date",notes:"The TfL N63 timetable lists both areas. Check direction, day after midnight and the exact boarding stop.",link:JOURNEY_SOURCES.n63},
] as const;

export const TUBE_ALTERNATIVES = [
  {name:"Old Marylebone Town Hall to Elephant & Castle / London Road",mode:"bus",detail:"Bus 453, direction shown toward New Cross. Check diversion and stop before leaving.",url:JOURNEY_SOURCES.bus453},
  {name:"Elephant & Castle / New Kent Road toward King’s Cross / York Way",mode:"bus",detail:"Bus 63 in the TfL timetable. Pick the correct service day and boarding stop.",url:JOURNEY_SOURCES.bus63},
  {name:"Elephant & Castle toward King’s Cross / York Way after dark",mode:"bus",detail:"Night bus N63. Select an actual date at the operator rather than inferring it runs whenever the Tube closes.",url:JOURNEY_SOURCES.n63},
  {name:"Weybridge to London Waterloo",mode:"rail",detail:"South Western Railway. Rail ticket validity is separate from avoiding the Underground; check your journey and fare.",url:"https://www.southwesternrailway.com/train-times/weybridge-to-london-waterloo"},
] as const;

export type ThreeLeg = { id:string; minutes:[number,number,number] };
export function rankThreeLegs(rows:ThreeLeg[], caps:[number,number,number]){
  if(caps.some(cap=>!Number.isFinite(cap)||cap<=0))return [];
  return rows.filter(row=>row.minutes.every(n=>Number.isFinite(n)&&n>=0))
    .map(row=>{
      const over=row.minutes.map((n,i)=>Math.max(0,n-caps[i]));
      return {...row,over,strict:over.every(n=>n===0),worst:Math.max(...row.minutes.map((n,i)=>n/caps[i])),total:row.minutes.reduce((a,n)=>a+n,0)};
    })
    .sort((a,b)=>Number(b.strict)-Number(a.strict)||a.worst-b.worst||a.total-b.total||a.id.localeCompare(b.id));
}
