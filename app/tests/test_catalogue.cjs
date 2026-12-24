const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const D=require("../demo-core"),G=require("../commissioning-core"),M=require("../monitoring-core"),X=require("../gcp10-core"),C=require("../ccp-core"),R=require("../regulatory-registry"),T=require("../threat-catalog");
require("../regulatory-registry-data");const reg=R.createRegistry(globalThis.GuardianRegulatoryData);
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},ok=(v)=>{assert.ok(v);checks++};
const inventory=[...T.universal,...Object.values(T.sectors).flat()];eq(inventory.length,90);eq(new Set(inventory.map(x=>x.id)).size,90);
const results=[];
for(const profile of Object.keys(D.DOMAINS)){
 const fixtures=[...T.casesFor(profile),...T.universal];eq(T.casesFor(profile).length,12);eq(fixtures.length,30);
 for(const c of fixtures){
  const u=D.run(profile,c.id,reg),report=u.report,cfg=report.commissioning.config;
  eq(u.catalog.id,c.id);eq(u.catalog.attackAttributed,false);eq(u.catalog.coverage,c.coverage);eq(report.emailDeliveryEnabled,false);eq(report.operationalAuthorization,false);eq(u.automaticControl,false);
  eq(report.readings.slice(0,12).every(e=>e.result.classification==="NO_DEVIATION_ESTABLISHED"&&!e.consolidated.priority),true);
  const cc=new C.Tracker(cfg),xx=new X.Tracker(cfg);
  for(const e of report.readings){eq(e.result,G.analyzeObservation(cfg,e.sample,e.sequence));eq(e.temporal,cc.advance(e.result,e.sequence));eq(e.consolidated,xx.advance(e.result,e.sequence));}
  for(const a of u.alerts){ok(a.body.includes("Catalogue scenario: "+c.id));ok(a.body.includes("not attack identification"));eq(a.references.profile,profile);eq(a.delivery,"PREVIEW_ONLY_NOT_SENT");}
  const observed=report.readings.slice(12),exact=u.firstExact!==null,fwatch=u.firstPriority!==null,withheld=observed.some(e=>!e.result.valid);
  let outcome;
  if(c.coverage==="TELEMETRY_GAP"){eq(u.alerts.length,0);eq(exact,false);eq(fwatch,false);eq(withheld,false);outcome="NOT_ASSESSED_REQUIRED_TELEMETRY_ABSENT";}
  else if(c.coverage==="QUALITY_GATE"){eq(withheld,true);ok(exact);eq(observed[0].consolidated.state,"QUALITY_WITHHELD");eq(observed[0].consolidated.priority,false);outcome="INVALID_EVIDENCE_WITHHELD";}
  else{eq(withheld,false);outcome=exact||fwatch?"OBSERVABLE_SYMPTOM_FLAGGED":"OBSERVABLE_SYMPTOM_NOT_FLAGGED";}
  results.push({profile,id:c.id,title:c.title,coverage:c.coverage,outcome,firstExact:u.firstExact,firstFWatch:u.firstPriority,alertPreviews:u.alerts.length,referenceReadings:12,postReferenceReadings:observed.length,requiredTelemetry:c.required,attackAttributed:false});
 }
}
const counts={};for(const r of results)counts[r.outcome]=(counts[r.outcome]||0)+1;
const effects=results.filter(x=>x.coverage==="EFFECT_PROXY");const byProfile={};for(const profile of Object.keys(D.DOMAINS)){const v=results.filter(x=>x.profile===profile);byProfile[profile]={runs:v.length,effects:v.filter(x=>x.coverage==="EFFECT_PROXY").length,flagged:v.filter(x=>x.outcome==="OBSERVABLE_SYMPTOM_FLAGGED").length,qualityWithheld:v.filter(x=>x.outcome==="INVALID_EVIDENCE_WITHHELD").length,gaps:v.filter(x=>x.coverage==="TELEMETRY_GAP").length};}
const summary={status:"CE04_CATALOGUE_TEST_EXECUTED",uniqueCatalogueEntries:inventory.length,evaluations:results.length,checks,counts,byProfile,effectExactOnly:effects.filter(x=>x.firstExact!==null).length,effectFWatch:effects.filter(x=>x.firstFWatch!==null).length,effectUnion:effects.filter(x=>x.outcome==="OBSERVABLE_SYMPTOM_FLAGGED").length,referenceReadings:results.length*12,referencePriorityOrAdvisoryCount:0,limitations:"Deterministic purpose-built synthetic observation fixtures, not independent blind benchmarks or attack attribution. No live inputs or actual email delivery.",results};
fs.writeFileSync(path.join(__dirname,"../evidence/catalogue-results.json"),JSON.stringify(summary,null,2)+"\n");
console.log(JSON.stringify({...summary,results:undefined}));
