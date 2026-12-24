const assert=require("node:assert/strict"),D=require("../demo-core"),G=require("../commissioning-core"),M=require("../monitoring-core"),R=require("../regulatory-registry");
require("../regulatory-registry-data");
const reg=R.createRegistry(globalThis.GuardianRegulatoryData);
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},ok=(v)=>{assert.ok(v);checks++};
for(const p of Object.keys(D.DOMAINS)){
 for(const k of Object.keys(D.CASES)){
  const run=D.run(p,k,reg),r=run.report;
  eq(r.commissioning.config.profileId,p);eq(r.commissioning.operationalAuthorization,false);eq(r.commissioning.approvals.every(x=>x.approved),true);
  eq(r.readings.length,12+D.CASES[k].steps.length);eq(r.emailDeliveryEnabled,false);eq(run.automaticControl,false);
  for(const e of r.readings){eq(e.result,G.analyzeObservation(r.commissioning.config,e.sample,e.sequence));eq(e.consolidated.operationalAuthorization,false);}
  for(const a of run.alerts){eq(a.delivery,"PREVIEW_ONLY_NOT_SENT");ok(a.body.includes("SIMULATED"));eq(a.references.profile,p);ok(a.references.references.length);ok(a.subject.startsWith("[SIMULATED]"));}
  if(k==="normal"){eq(run.alerts.length,0);eq(run.firstPriority,null);}
  else{ok(run.alerts.length>0);eq(run.alerts[0].sequence,13);}
  if(k==="drift"){eq(run.firstExact,null);eq(run.firstPriority,13);eq(r.readings[12].result.observedMaxCurvature,"0");eq(run.alerts[0].signals,["CCP priority episode"]);ok(run.alerts[0].body.includes("Potential regulatory context"));}
  if(k==="common"){eq(r.readings[12].result.observedMaxCurvature,"0");eq(r.readings[12].consolidated.hardLimitPriority,true);}
  if(k==="local"||k==="spread"){eq(run.firstExact,13);eq(run.firstPriority,13);}
  if(["quality","stale","units","unknown","source"].includes(k)){eq(r.readings[12].result.valid,false);eq(run.firstPriority,null);eq(r.readings[12].consolidated.state,"QUALITY_WITHHELD");ok(run.alerts[0].body.includes("Mathematics withheld"));}
  if(k==="near"){eq(run.firstExact,null);eq(run.firstPriority,13);}
  if(k==="relapse"){eq(run.firstExact,13);eq(run.alerts.length,2);eq(run.alerts[1].sequence,20);ok(r.readings.slice(14,19).every(e=>e.consolidated.recoveryReview));}
 }
}
assert.throws(()=>D.run("unknown","local",reg));assert.throws(()=>D.run("water","not-a-case",reg));
console.log(JSON.stringify({status:"CE03_SNAPSHOT_DEMOS_PASSED",domains:6,cases:15,runs:90,checks:checks+2,delivery:false,real_browser:false}));
