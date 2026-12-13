const assert=require("node:assert/strict");
const test=require("node:test");
const path=require("node:path");
const Module=require("node:module");
const fs=require("node:fs");
const root=path.resolve(__dirname,"..");
const orig=Module._resolveFilename;
Module._resolveFilename=function(req,parent,isMain,opts){return orig.call(this,req.startsWith("@/")?path.join(root,req.slice(2)):req,parent,isMain,opts);};
const get=require("jiti")(__filename);
const {workdayCosts,moveInCash,breakEven,nextMonthlyReview,reviewCalendar,PLANNING_TOOLS}=get("../lib/planning-tools.ts");
const {rankThreeLegs,TRAVEL_TOOLS,NIGHT_OPTIONS,TUBE_ALTERNATIVES}=get("../lib/travel-lab.ts");
const {EVIDENCE_TOPICS,PARKS,FACILITIES,ACCESS_NOTES,HOUSING_COMPOSITION,ROOM_SNAPSHOTS,FRESHNESS_ROWS}=get("../lib/area-evidence.ts");
const {NEIGHBOURHOODS_BY_ID}=get("../lib/data/neighbourhoods.ts");
test("commute costs at 2, 3 and 5 days allow for applicable weekly caps and blank caps",()=>{
  assert.deepEqual(workdayCosts(10,48,35),[
    {days:2,weekly:20,monthly:80,annual:960},
    {days:3,weekly:30,monthly:120,annual:1440},
    {days:5,weekly:35,monthly:140,annual:1680},
  ]);
  assert.equal(workdayCosts(10,48,null)[2].weekly,50);
  assert.equal(workdayCosts(10,300,null)[0].annual,1040);
});
test("move-in total uses amounts still due and rejects negative credits",()=>{
  assert.equal(moveInCash({rentDue:950,depositDue:950,moving:30.25,other:0,buffer:100}),2030.25);
  assert.equal(moveInCash({rentDue:950,depositDue:-700,moving:30,other:NaN,buffer:0}),980);
});
test("break-even distinguishes cheapest choice and no possible saving",()=>{
  assert.deepEqual(breakEven(1000,150,1200,50),{totalA:1150,totalB:1250,gap:100,cheaper:"A",commuteCeilingA:250});
  assert.equal(breakEven(1350,0,1200,50).commuteCeilingA,-100);
  assert.equal(breakEven(1000,300,1250,50).cheaper,"tie");
});
test("monthly review date survives year rollover and generic ICS contains no saved areas",()=>{
  assert.equal(nextMonthlyReview(new Date("2026-12-31T12:00:00Z")),"2027-01-28");
  assert.equal(nextMonthlyReview(new Date("2026-01-31T12:00:00Z")),"2026-02-28");
  const ics=reviewCalendar("2027-01-28",new Date("2026-12-13T20:00:00Z"),"test-reminder-123");
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20270128\r\nRRULE:FREQ=MONTHLY"));
  assert.ok(ics.includes("DTSTAMP:20261213T200000Z"));
  assert.ok(!/covent|kilburn|camden|@gmail/i.test(ics));
  assert.equal(reviewCalendar("2027-02-30",new Date(),"test-reminder-123"),null);
  assert.equal(reviewCalendar("2027-02-28",new Date(),"bad\r\nFIELD:bad"),null);
});
test("three destinations preserve all three caps and exclude missing measurements",()=>{
  const r=rankThreeLegs([
    {id:"one",minutes:[10,10,35]},
    {id:"two",minutes:[20,30,15]},
    {id:"three",minutes:[20,30,NaN]},
    {id:"four",minutes:[20,30,20]},
  ],[35,35,20]);
  assert.deepEqual(r.map(i=>i.id),["two","four","one"]);
  assert.deepEqual(r[2].over,[0,0,15]);
  assert.equal(r[0].strict,true);
  assert.deepEqual(rankThreeLegs([{id:"one",minutes:[10,10,10]}],[0,35,20]),[]);
});
test("20-tool ledger maps to canonical indexable paths and dated source coverage",()=>{
  assert.equal(PLANNING_TOOLS.length+TRAVEL_TOOLS.length+EVIDENCE_TOPICS.length+1,20);
  assert.equal(new Set([...PLANNING_TOOLS,...TRAVEL_TOOLS,...EVIDENCE_TOPICS].map(r=>r.id)).size,19);
  assert.ok(FRESHNESS_ROWS.some(r=>r.live&&r.date===null));
  assert.ok(FRESHNESS_ROWS.filter(r=>!r.live).every(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)));
  for(const area of [...PARKS,...FACILITIES,...ACCESS_NOTES]){
    assert.ok(Object.hasOwn(NEIGHBOURHOODS_BY_ID,area.areaId),area.areaId);
    assert.match(area.source,/^https:\/\//);
  }
  assert.equal(NIGHT_OPTIONS.filter(o=>o.when==="weekend").length,1);
  assert.ok(TUBE_ALTERNATIVES.some(o=>o.mode==="rail")&&TUBE_ALTERNATIVES.some(o=>o.mode==="bus"));
  assert.equal(HOUSING_COMPOSITION.reduce((a,b)=>a+b.v2021,0),100);
  assert.deepEqual(ROOM_SNAPSHOTS.map(r=>r.gbp),[979,1002]);
  assert.ok(ROOM_SNAPSHOTS[0].sample.includes("150,000")&&ROOM_SNAPSHOTS[1].sample.includes("103,000"));
  assert.ok(ROOM_SNAPSHOTS.every(r=>r.sample.includes("not stated")));
});
test("the new private planning tools do not forward inputs to analytics or network",()=>{
  for(const filename of ["components/LocalPlanningTools.tsx","components/TravelLab.tsx"]){
    const code=fs.readFileSync(path.join(root,filename),"utf8");
    assert.doesNotMatch(code,/fetch\s*\(|sendBeacon\s*\(|trackEvent\s*\(|gtag\s*\(/);
  }
});
