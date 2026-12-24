/* ED06: reusable synthetic-only monitoring orchestration, using the commissioning kernel. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./commissioning-core.js"),require("./ccp-core.js"),require("./gcp10-core.js"));
  else root.GuardianMonitoring=factory(root.GuardianCommissioning,root.GuardianCCP,root.GuardianGCP10);
})(typeof globalThis!=="undefined"?globalThis:this,function(G,C,X){
  "use strict";
  const copy=x=>JSON.parse(JSON.stringify(x)),check=(ok,msg)=>{if(!ok)throw new Error(msg);};
  const SCENARIOS=Object.freeze({
    nominal:"Nominal reference",near_reference:"Near-reference synthetic observation",relation:"Localized relationship deviation",
    excursion:"Localized operating excursion",spread:"Changing multi-node disturbance",
    common:"Common-mode operating excursion",collective_drift:"Subthreshold collective drift (GCP03)",boundary:"Uncertain operating-limit boundary",
    edge:"Small relationship difference (curvature bound may withhold)",
    missing:"Missing mandatory measurement",stale:"Stale measurement",
    units:"Incorrect native unit",unknown:"Unexpected unmapped measurement",source:"Unrecognized measurement source"
  });
  const LABELS=Object.freeze({
    NO_DEVIATION_ESTABLISHED:"No deviation established",
    RELATIONSHIP_DEVIATION:"Modeled relationship deviation",
    OPERATING_LIMIT_EXCEEDED:"Demonstration operating limit exceeded",
    RELATIONSHIP_AND_LIMIT_EXCEEDED:"Relationship deviation and operating limit exceeded",
    RELATIONSHIP_AND_LIMIT_UNCERTAIN:"Relationship deviation and uncertain operating limit",
    OPERATING_LIMIT_UNCERTAIN:"Operating-limit status uncertain",
    DATA_QUALITY_WITHHELD:"Data quality insufficient — mathematical assessment withheld"
  });
  const MAX_READINGS=120;
  const LIMITATION="Synthetic observations only. No cyber intrusion attribution, causal propagation, legal applicability, operational continuity or safety determination. No live telemetry, control, delivery or external filing.";
  function scenarioSample(config,scenario,sequence,occurrence=1){
    check(Object.hasOwn(SCENARIOS,scenario),"Unknown simulation scenario");
    check(Number.isSafeInteger(occurrence)&&occurrence>0,"Invalid scenario occurrence");
    const n=config.graph.nodes.length,x=Array(n).fill("0");
    if(scenario==="near_reference")x.fill("1/10");
    if(scenario==="relation")x[1]="1/2";
    if(scenario==="excursion")x[1]="2";
    if(scenario==="common")x.fill("2");
    if(scenario==="collective_drift")x.fill(String(Math.min(8,occurrence))+"/10");
    if(scenario==="boundary")x.fill("1");
    if(scenario==="edge")x[0]="3/20";
    if(scenario==="spread"){
      x[0]="2";
      // Scripted evolving observations, not a causal or attack model.
      if(occurrence>=2)x[1]="3/2";
      if(occurrence>=3)x[2]="1/2";
      if(n===5&&occurrence>=4){x[3]="1/2";x[4]="1/2";}
    }
    const sample=G.syntheticObservation(config,x,sequence);
    if(scenario==="missing")sample.measurements.splice(1,1);
    if(scenario==="stale")sample.measurements[1].evidence="stale";
    if(scenario==="units")sample.measurements[1].unit="incompatible-unit";
    if(scenario==="unknown")sample.measurements.push({id:"unknown-sensor",unit:"unknown",source:"SIM-UNKNOWN",evidence:"current",value:"0"});
    if(scenario==="source")sample.measurements[1].source="UNDECLARED";
    return sample;
  }
  function referenceSelection(reg,profile,tags){
    const refs=reg.referencesFor(profile,tags);
    return refs;
  }
  function fingerprint(result){
    if(!result.valid)return JSON.stringify([result.classification,result.reasons]);
    return JSON.stringify([result.classification,result.nodes.filter(n=>n.curvatureBeyondBound).map(n=>n.id),
      result.nodes.filter(n=>n.operatingStatus!=="WITHIN_DEMO_LIMIT").map(n=>[n.id,n.operatingStatus]),
      result.affectedRelationships.map(e=>[e.from,e.to])]);
  }
  function emailPreview(alert){
    check(alert&&alert.delivery==="PREVIEW_ONLY_NOT_SENT","Invalid alert preview");
    const o=alert.observation,r=o.result,c=alert.regulatory;
    const lines=[
      "To: [authorized recipient not configured]",
      "Subject: [SIMULATED] ArchenFrame Guardian — "+LABELS[r.classification]+" — "+alert.profileName,
      "",
      "ArchenFrame™ Guardian | Critical Infrastructure Diagnostics & Resilience",
      "SIMULATED ALERT — NOT SENT",
      "Event "+alert.id+" | Sample "+o.sequence+" | "+o.timestamp+" (untrusted local clock, UTC representation)",
      "Environment: "+alert.profileName+" | Commissioning revision "+alert.revision,
      "Classification: "+LABELS[r.classification],
      "Scenario: "+(o.scenarioLabel||SCENARIOS[o.scenario])+" (scripted test input, not inferred attribution)",
      r.valid?"Observed max |Lx|: "+r.observedMaxCurvature+"; certified conditional error bound: "+r.curvatureBound+
        "; curvature exceeds bound: "+(r.curvatureBeyondBound?"yes":"no"):"Mathematics withheld: "+r.reasons.join("; "),
      r.valid?"Observed common mode: "+(r.observedCommonMode?"yes":"no")+"; independent illustrative limit: |x| ≤ 1 (not a site limit).":"",
      ...r.nodes.map(n=>n.name+": "+n.nativeValue+" "+n.unit+"; x="+n.normalized+" ± "+n.uncertainty+"; curvature="+n.curvature+"; "+n.operatingStatus),
      "Modeled relationship differences (not causal paths): "+(r.affectedRelationships.map(e=>e.fromName+" ↔ "+e.toName+" ("+e.weightedDifference+" > "+e.weightedUncertainty+")").join("; ")||"none established"),
      ...r.couplings.map(k=>k.name+": max transported curvature "+k.observedMax+"; conditional error bound "+k.errorBound),
      "",
      "Reference registry "+c.version+" ("+c.jurisdiction+"); applicability OWNER_REVIEW_REQUIRED; reportability NOT_DETERMINED; compliance NOT_ASSESSED.",
      ...c.references.flatMap(v=>[v.id+" | "+v.title+" | "+(v.kind==="guidance"?"guidance":"mandatory if applicable"),
        "Scope: "+v.applicability,"Trigger: "+v.trigger,"Timing (reference only): "+v.timing,
        "Evidence: "+v.evidence,"Escalation: "+v.escalation,"Source: "+v.sourceUrl]),
      "",
      "Advisory next step: verify data quality and independent operating information; refer to the designated human incident owner and applicable procedures. Do not infer an attack, issue control commands or calculate a filing clock from this alert.",
      LIMITATION
    ];
    return lines.join("\n");
  }
  class Monitor{
    #session;#registry;#clock;#receipt;#receiptKey;#state="READY";#reason="";#history=[];#alerts=[];#events=[];
    #lastFingerprint=null;#lastScenario=null;#occurrence=0;#temporal;#consolidated;#consolidatedEvents=[];#lastConsolidatedState=null;#temporalEvents=[];#lastTemporalState=null;
    constructor(session,registry,clock=()=>new Date().toISOString()){
      check(session instanceof G.Session,"Current in-memory commissioning session required");
      check(registry&&typeof registry.referencesFor==="function","Versioned regulatory registry required");
      this.#session=session;this.#registry=registry;this.#clock=clock;
      this.#receipt=session.report();this.#receiptKey=JSON.stringify(this.#receipt);
      check(this.#receipt.regulatory&&JSON.stringify(this.#receipt.regulatory)===JSON.stringify(registry.referencesFor(this.#receipt.config.profileId)),"Commissioning registry revision mismatch");
      check(this.#receipt.operationalAuthorization===false&&this.#receipt.liveMonitoringEnabled===false&&this.#receipt.customerData===false,"Only synthetic commissioning accepted");
      this.#temporal=new C.Tracker(this.#receipt.config);
      this.#consolidated=new X.Tracker(this.#receipt.config);
      this.#log("Created synthetic monitoring run");
    }
    #now(){const t=this.#clock();check(typeof t==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(t)&&Number.isFinite(Date.parse(t)),"Invalid display clock");return t;}
    #log(event,timestamp=this.#now()){this.#events.push({sequence:this.#history.length,timestamp,event});}
    sync(){
      if(this.#state==="INVALIDATED")return false;
      let current=false;
      try{current=JSON.stringify(this.#session.report())===this.#receiptKey;}catch(e){}
      if(!current){
        this.#state="INVALIDATED";this.#reason="Commissioning receipt changed or withdrawn. Start a new run after current commissioning.";
        this.#log(this.#reason);
      }
      return current;
    }
    start(){
      check(this.sync(),"Current commissioning receipt required");
      check(this.#history.length<MAX_READINGS,"Run reading cap reached; export and start a new run");
      if(this.#state==="RUNNING")return this.snapshot();
      this.#state="RUNNING";this.#reason="";this.#log("Synthetic monitoring started/resumed");return this.snapshot();
    }
    pause(){
      if(this.sync()&&this.#state==="RUNNING"){this.#state="PAUSED";this.#reason="Paused by evaluator";this.#log(this.#reason);}
      return this.snapshot();
    }
    tickFixture(sample,label){return this.tick("catalog_fixture",sample,label);}
    tick(scenario,fixture=null,fixtureLabel=null){
      check(this.sync(),"Commissioning changed; synthetic monitoring stopped");
      check(this.#state==="RUNNING","Synthetic monitor is not running");
      check(this.#history.length<MAX_READINGS,"Run cap reached");
      const catalog=scenario==="catalog_fixture";
      check(catalog?fixture&&fixture.synthetic===true&&typeof fixtureLabel==="string"&&fixtureLabel.length<=200:Object.hasOwn(SCENARIOS,scenario)&&fixture===null,"Unknown or invalid synthetic simulation input");
      const sequence=this.#history.length+1,occurrence=this.#lastScenario===scenario?this.#occurrence+1:1,timestamp=this.#now();
      const sample=catalog?copy(fixture):scenarioSample(this.#receipt.config,scenario,sequence,occurrence);
      const result=G.analyzeObservation(this.#receipt.config,sample,sequence);
      const temporal=this.#temporal.advance(result,sequence);
      const consolidated=this.#consolidated.advance(result,sequence);
      const entry={sequence,timestamp,scenario,scenarioOccurrence:occurrence,sample,result,temporal,consolidated,...(catalog?{scenarioLabel:fixtureLabel}:{})};
      if(consolidated.state!==this.#lastConsolidatedState||consolidated.renewedWatchPriority||consolidated.epochReset){
        this.#consolidatedEvents.push({sequence,timestamp,state:consolidated.state,priority:consolidated.priority,
          recoveryReview:consolidated.recoveryReview,rawAdvisory:consolidated.rawAdvisory,renewedWatchPriority:consolidated.renewedWatchPriority,
          reason:consolidated.reason,delivery:"PREVIEW_ONLY_NOT_SENT",operationalAuthorization:false});
        this.#lastConsolidatedState=consolidated.state;
      }
      if(temporal.state!==this.#lastTemporalState){
        this.#temporalEvents.push({sequence,timestamp,state:temporal.state,priority:temporal.priority,recoveryReview:temporal.recoveryReview,
          rawTemporalAdvisory:temporal.rawTemporalAdvisory,reason:temporal.reason,delivery:"PREVIEW_ONLY_NOT_SENT",
          operationalAuthorization:false,preview:"[SIMULATED] "+this.#receipt.config.profileName+" — "+temporal.description+" — sample "+sequence+". "+temporal.reason+" "+C.LIMITATION});
        this.#lastTemporalState=temporal.state;
      }
      this.#history.push(entry);this.#lastScenario=scenario;this.#occurrence=occurrence;
      const key=fingerprint(result),abnormal=result.classification!=="NO_DEVIATION_ESTABLISHED";
      if(abnormal&&key!==this.#lastFingerprint){
        const profile=this.#receipt.config.profileId;
        const regulatory=referenceSelection(this.#registry,profile,result.tags);
        const alert={id:"SIM-"+String(this.#alerts.length+1).padStart(3,"0"),revision:this.#receipt.revision,
          profile,profileName:this.#receipt.config.profileName,observation:copy(entry),regulatory,
          delivery:"PREVIEW_ONLY_NOT_SENT",automaticFiling:false,liveMonitoring:false,limitations:LIMITATION};
        alert.emailPreview=emailPreview(alert);this.#alerts.push(alert);
        this.#log("Generated new simulated advisory "+alert.id,timestamp);
      }else if(!abnormal&&this.#lastFingerprint!==null&&key!==this.#lastFingerprint){
        this.#log("No current deviation established; previous advisories retained, recovery not established",timestamp);
      }
      this.#lastFingerprint=key;
      if(sequence===MAX_READINGS){this.#state="COMPLETE";this.#reason="120-reading demonstration cap reached";this.#log(this.#reason,timestamp);}
      return this.snapshot();
    }
    snapshot(){
      this.sync();
      return copy({state:this.#state,reason:this.#reason,commissioning:this.#receipt,readings:this.#history,alerts:this.#alerts,events:this.#events,
        temporalVersion:C.VERSION,temporalEvents:this.#temporalEvents,temporalLimitations:C.LIMITATION,
        consolidatedVersion:X.VERSION,consolidatedEvents:this.#consolidatedEvents,consolidatedLimitations:X.LIMITATION,
        maxReadings:MAX_READINGS,synthetic:true,actualTelemetry:false,liveMonitoringEnabled:false,
        emailDeliveryEnabled:false,automaticFiling:false,operationalAuthorization:false,clockTrust:"UNTRUSTED_LOCAL_UTC",limitations:LIMITATION});
    }
    report(){return this.snapshot();}
  }
  return Object.freeze({SCENARIOS,LABELS,MAX_READINGS,scenarioSample,emailPreview,Monitor});
});
