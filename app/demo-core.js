/* CE04: deterministic catalogue and snapshot demonstrations, using the unchanged GCP10 mathematical engine. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./commissioning-core"),require("./monitoring-core"),require("./regulatory-registry"),require("./threat-catalog"));
  else root.GuardianDemo=factory(root.GuardianCommissioning,root.GuardianMonitoring,root.GuardianRegulatory,root.GuardianThreatCatalog);
})(typeof globalThis!=="undefined"?globalThis:this,function(G,M,R,T){
"use strict";
const repeat=(s,n)=>Array(n).fill(s),baseline=12;
const DOMAINS={
 power:{name:"Power Grid & Utilities",short:"Power",context:"Voltage, delivered power and grid frequency",local:"Delivered-power excursion",spread:"Multi-signal grid disturbance"},
 banking:{name:"Banking & Finance",short:"Banking",context:"Transaction requests, settlements and processing delay",local:"Settlement-volume excursion",spread:"Multi-signal transaction disturbance"},
 water:{name:"Water & SCADA",short:"Water",context:"Reservoir level, discharge pressure and distribution flow",local:"Pump-pressure excursion",spread:"Multi-signal water disturbance"},
 telecom:{name:"Telecommunications",short:"Telecom",context:"Offered traffic, delivered traffic and service latency",local:"Delivered-traffic excursion",spread:"Multi-signal network disturbance"},
 industry:{name:"Industrial & Supply Chain",short:"Industry",context:"Incoming material, production and dispatch",local:"Production-volume excursion",spread:"Multi-signal supply disturbance"},
 integrated:{name:"Integrated Five-Domain Environment",short:"5+1 integrated",context:"Power, banking, water, telecom and industry together",local:"Banking-signal excursion",spread:"Cross-domain disturbance"}
};
const CASES={
 local:{title:"Localized excursion",description:"One modeled measurement moves beyond the illustrative operating envelope.",steps:repeat("excursion",3)},
 spread:{title:"Evolving disturbance",description:"Successive modeled measurements deviate. Examine changing relationships.",steps:repeat("spread",5)},
 common:{title:"Common-mode excursion",description:"All normalized readings shift together. Curvature alone is blind to the shift.",steps:repeat("common",3)},
 drift:{title:"Subthreshold collective drift",description:"Small synchronized changes build up within the operating limit. Compare CCP with exact geometry.",steps:repeat("collective_drift",8)},
 relapse:{title:"Disturbance returns",description:"An excursion recedes, then returns. Inspect review and renewed priority.",steps:["excursion","excursion",...repeat("nominal",5),"excursion","excursion"]},
 quality:{title:"Missing measurement",description:"Required evidence is deliberately withheld. Guardian must not invent a mathematical result.",steps:["missing","missing","nominal"]},
 normal:{title:"Nominal control",description:"Unchanged reference signals provide a non-disturbance comparison.",steps:repeat("nominal",8)},
 relation:{title:"Localized relationship deviation",description:"A single subthreshold signal changes relative to its neighbors.",steps:repeat("relation",3),extra:true},
 boundary:{title:"Uncertain operating boundary",description:"Readings sit on the illustrative limit; uncertainty prevents a definitive limit verdict.",steps:repeat("boundary",3),extra:true},
 edge:{title:"Small relationship difference",description:"A small difference may exceed an edge uncertainty while graph curvature remains inconclusive.",steps:repeat("edge",3),extra:true},
 near:{title:"Near-reference observation",description:"A small uniform shift probes sensitivity; an alert here need not imply an incident.",steps:["near_reference","near_reference","nominal"],extra:true},
 stale:{title:"Stale measurement",description:"A required observation is marked stale; numeric evidence must be withheld.",steps:["stale","nominal"],extra:true},
 units:{title:"Incorrect native unit",description:"A measurement has an incompatible unit.",steps:["units","nominal"],extra:true},
 unknown:{title:"Unexpected unmapped measurement",description:"An undeclared observation is introduced into the synthetic evidence.",steps:["unknown","nominal"],extra:true},
 source:{title:"Unrecognized source",description:"A required reading arrives from a source outside the synthetic declaration.",steps:["source","nominal"],extra:true}
};
const names={WARMUP:"Warm-up",NO_TEMPORAL_ESCALATION:"No current escalation",STATISTICAL_PRIORITY:"CCP statistical priority",HARD_LIMIT_PRIORITY:"Exact hard-limit priority",RECOVERY_REVIEW:"Recovery review (not clearance)",QUALITY_WITHHELD:"Data quality withheld",NUMERIC_WITHHELD:"Numeric evidence withheld",CALIBRATION_WITHHELD:"Calibration withheld",SEQUENCE_WITHHELD:"Sequence withheld"};
function stateName(s){return names[s]||s||"Unavailable"}
function refsForPriority(reg,p){return reg.referencesFor(p,["disruption","response"]);}
function evidenceLine(e){
 const r=e.result,x=e.consolidated;
 return r.valid?"max |Lx| = "+r.observedMaxCurvature+"; conditional bound = "+r.curvatureBound+"; common mode = "+(r.observedCommonMode?"yes":"no")+"; exact assessment = "+M.LABELS[r.classification]+"; CCP state = "+stateName(x.state):"Mathematical assessment withheld: "+r.reasons.join("; ");
}
function catalogFrames(c,config){
 const n=config.graph.nodes.length,zero=()=>Array(n).fill("0");
 if(c.coverage==="TELEMETRY_GAP")return [zero(),zero(),zero()].map(offsets=>({offsets}));
 if(c.coverage==="QUALITY_GATE")return [{offsets:zero(),fault:c.fault},{offsets:zero()}];
 if(Array.isArray(c.frames))return c.frames.map(offsets=>({offsets}));
 const service={power:["-1/2","-3/2","-1/4"],banking:["-1/2","-3/2","1"],water:["0","-1/2","-3/2"],telecom:["1/2","-3/2","1"],industry:["0","-3/2","-1/2"],integrated:["-1/2","-1","-1/2","-3/2","-1"]};
 if(c.frames==="service")return [zero(),service[config.profileId],service[config.profileId]].map(offsets=>({offsets}));
 if(c.frames==="local")return ["1/2","1","3/2"].map(v=>{const offsets=zero();offsets[1]=v;return {offsets};});
 throw Error("Missing catalogue fixture");
}
function run(profile,kind,registry){
 if(!Object.hasOwn(DOMAINS,profile))throw Error("Unknown demonstration selection");
 const catalog=T.get(profile,kind),c=Object.hasOwn(CASES,kind)?CASES[kind]:null;
 if(!catalog&&!c)throw Error("Unknown demonstration selection");
 const s=new G.Session("nominal",profile,registry);
 // Only approved built-in synthetic fixtures; isolated session; never an operational authorization.
 s.excludeSpare(true);for(const cert of s.snapshot().evaluation.couplings){if(!cert.passed)throw Error("Synthetic certificate failed");s.approve(cert.id,true);}
 s.confirmScope(true);s.commission();
 const m=new M.Monitor(s,registry);m.start();
 for(const sc of repeat("nominal",baseline))m.tick(sc);
 if(catalog){
   const cfg=s.report().config;
   for(const [i,frame] of catalogFrames(catalog,cfg).entries()){
     const sequence=baseline+i+1,sample=G.syntheticObservation(cfg,frame.offsets,sequence);
     if(frame.fault==="missing")sample.measurements.splice(1,1);
     else if(frame.fault==="stale")sample.measurements[1].evidence="stale";
     else if(frame.fault==="sequence")sample.sequence=sequence-1;
     m.tickFixture(sample,catalog.id+" — "+catalog.title);
   }
 }else for(const sc of c.steps)m.tick(sc);
 m.pause();const report=m.report(),alerts=[],exactBySample=new Map(report.alerts.map(a=>[a.observation.sequence,a]));
 let priorPriority=false;
 for(const e of report.readings){
  const x=e.consolidated,a=exactBySample.get(e.sequence),newPriority=x.priority&&(!priorPriority||x.renewedWatchPriority);
  if(a||newPriority){
   const title=a?M.LABELS[a.observation.result.classification]:stateName(x.state);
   const references=a?a.regulatory:refsForPriority(registry,profile);
   const signals=[a?"Exact advisory":null,newPriority?"CCP priority episode":null].filter(Boolean);
   const subject="[SIMULATED] Guardian — "+title+" — "+DOMAINS[profile].name;
   const detail=evidenceLine(e);
   let shortBody="ArchenFrame Guardian | SYNTHETIC DEMONSTRATION — NOT A LIVE INCIDENT\n"+title+" | "+DOMAINS[profile].name+" | Sample "+e.sequence+"\n"+detail+"\n"+x.reason+"\nPotential regulatory references (owner review required): "+references.references.map(v=>v.id).join(", ")+"\nNo attack attribution, actual control, regulatory determination, or automatic filing. See full evidence in workbench.";
   let body=a?a.emailPreview.split("\n").slice(2).join("\n"):"ArchenFrame™ Guardian | CCP diagnostic advisory\nSIMULATED — NOT SENT\nContiguous sample "+e.sequence+" | "+DOMAINS[profile].name+"\n"+detail+"\nPotential regulatory context selected for investigation only; not an exact-rule alert.\n"+references.references.map(v=>v.id+" — "+v.title+"\nApplicability: "+v.applicability+"\nTrigger: "+v.trigger+"\nTiming: "+v.timing+"\nSource: "+v.sourceUrl).join("\n\n");
   body+="\n\nGCP10 CCP evidence\n"+detail+"\nFWatch priority: "+String(x.priority)+"; FV comparison: "+String(x.vectorOnlyPriority)+"; preserved raw advisory: "+String(x.rawAdvisory)+"; recovery review: "+String(x.recoveryReview)+"\n"+x.reason+"\nSynthetic only; responsible engineer must review evidence and regulatory applicability. No actual delivery or control.";
   if(catalog){const context="\nCatalogue scenario: "+catalog.id+" "+catalog.title+" | "+catalog.coverage+"\nOnly the synthetic symptom was evaluated; this is not attack identification. Additional evidence required: "+catalog.required;body+=context;shortBody+=context;}
   alerts.push({id:"DEMO-"+String(alerts.length+1).padStart(2,"0"),sequence:e.sequence,title,signals,subject,body,shortBody,references,delivery:"PREVIEW_ONLY_NOT_SENT"});
  }
  priorPriority=x.priority;
 }
 const firstAlert=alerts[0],firstPriority=report.readings.find(e=>e.consolidated.priority);
 const firstExact=report.alerts[0]?.observation;
 const focused=report.readings.find(e=>e.sequence===(firstAlert?.sequence||firstPriority?.sequence||baseline+1));
 return {profile,kind,caseTitle:catalog?catalog.id+" — "+catalog.title:kind==="local"?DOMAINS[profile].local:kind==="spread"?DOMAINS[profile].spread:c.title,catalog:catalog?{id:catalog.id,title:catalog.title,description:catalog.description,coverage:catalog.coverage,required:catalog.required,attackAttributed:false}:null,baseline,report,alerts,firstExact:firstExact?.sequence??null,firstPriority:firstPriority?.sequence??null,focus:focused.sequence,synthetic:true,previewOnly:true,automaticControl:false};
}
return Object.freeze({DOMAINS,CASES,baseline,stateName,evidenceLine,run,CATALOG:T});
});
