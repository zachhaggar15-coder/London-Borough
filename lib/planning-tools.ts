export const PLANNING_REVIEW = "2026-12-13";
export const PLANNING_TOOLS = [
  { id:"office-travel", title:"Travel costs for 2, 3 or 5 office days", summary:"Compare the same actual journey at three office schedules, with an optional verified weekly cap." },
  { id:"moving-cash", title:"Moving-day cash calculator", summary:"Budget for amounts due before getting the keys without counting an expected deposit refund." },
  { id:"rent-travel-break-even", title:"Rent and travel break-even", summary:"Find how much extra travel would wipe out the cheaper rent." },
  { id:"campus-budget", title:"London campus and student budget planner", summary:"Compare costs as a student and check travel from your actual campus." },
  { id:"viewing-notes", title:"Private viewing notes", summary:"Record what you saw and optionally download your notes. Nothing is shared automatically." },
  { id:"compare-flats", title:"Compare two real flats privately", summary:"Enter your own listings, bills and travel. Keep the comparison in this browser." },
  { id:"saved-area-review", title:"Saved-area monthly review", summary:"Opt into a local check-in and optionally add a generic reminder to your own calendar." },
] as const;
export type PlanningTool = typeof PLANNING_TOOLS[number]["id"];
export const amount = (n: number) => Number.isFinite(n) && n > 0 ? n : 0;
export const moneyRound = (n: number) => Math.round((n+Number.EPSILON)*100)/100;

export function workdayCosts(daily: number, weeks: number, cap: number | null) {
  const w = Math.max(0, Math.min(52, amount(weeks)));
  return [2,3,5].map(days => {
    const uncapped = amount(daily)*days;
    const weekly = cap == null || !Number.isFinite(cap) || cap <= 0 ? uncapped : Math.min(uncapped,cap);
    return { days, weekly:moneyRound(weekly), monthly:moneyRound(weekly*w/12), annual:moneyRound(weekly*w) };
  });
}

export function moveInCash(input:{ rentDue:number; depositDue:number; moving:number; buffer:number; other:number }) {
  return moneyRound(Object.values(input).reduce((total,value)=>total+amount(value),0));
}

export function breakEven(baseA:number, commuteA:number, baseB:number, commuteB:number) {
  const totalA = moneyRound(amount(baseA)+amount(commuteA));
  const totalB = moneyRound(amount(baseB)+amount(commuteB));
  return { totalA, totalB, gap:moneyRound(Math.abs(totalA-totalB)),
    cheaper:totalA===totalB?"tie":totalA<totalB?"A":"B",
    commuteCeilingA:moneyRound(totalB-amount(baseA)) } as const;
}

export function nextMonthlyReview(now: Date) {
  const d = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,Math.min(28,now.getUTCDate()),12));
  return d.toISOString().slice(0,10);
}

export function reviewCalendar(start: string, stamp: Date, uid: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^[a-z0-9-]{8,80}$/i.test(uid)) return null;
  const check = new Date(start+"T00:00:00Z");
  if (!Number.isFinite(check.getTime()) || check.toISOString().slice(0,10)!==start) return null;
  return [
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Where in London//Local Area Review//EN",
    "CALSCALE:GREGORIAN","BEGIN:VEVENT",`UID:${uid}@where-in-london`,
    `DTSTAMP:${stamp.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"")}`,
    `DTSTART;VALUE=DATE:${start.replace(/-/g,"")}`,"RRULE:FREQ=MONTHLY",
    "SUMMARY:Review saved London areas","DESCRIPTION:Check your saved areas and the date of the sources in your usual browser.",
    "END:VEVENT","END:VCALENDAR","",
  ].join("\r\n");
}
