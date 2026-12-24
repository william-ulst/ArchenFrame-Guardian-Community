/* ED07: conditional synthetic recovery assessment using the same monitoring run and Q kernel. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./commissioning-core.js"),require("./monitoring-core.js"));
  else root.GuardianRecovery=factory(root.GuardianCommissioning,root.GuardianMonitoring);
})(typeof globalThis!=="undefined"?globalThis:this,function(G,M){
  "use strict";
  const copy=x=>JSON.parse(JSON.stringify(x)),check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const LIMITATION="Synthetic evidence only. Counts concern modeled observation envelopes, not remaining actual service capacity. No causal inference, cyber attribution, operational restoration, safety clearance, legal determination, control, filing or alert delivery.";
  const RECOVERY_SCENARIOS=Object.freeze({
    relation:"Partial recovery example — relationship deviation remains",
    boundary:"Uncertain operating boundary",
    near_reference:"Near-reference example — small common-mode offset",
    nominal:"Declared nominal reference",
    edge:"Reference proximity but link difference remains",
    missing:"Missing required evidence",
    stale:"Stale required evidence",
    common:"Common-mode relapse example",
    excursion:"Localized relapse example"
  });
  function guidance(assessment){
    if(!assessment)return ["Acquire complete fresh synthetic observations under the current commissioning receipt."];
    if(!assessment.valid)return ["Withhold capability and restoration conclusions. Ask the authorized data owner to review missing, stale or invalid source evidence."];
    const advice=[];
    if(assessment.capability.definiteExceeded)advice.push("Review independent operating information with the authorized operator; follow approved site incident procedures.");
    if(assessment.capability.uncertain)advice.push("Obtain independent evidence for intervals overlapping the demonstration limit.");
    if(assessment.conditions.some(c=>c.id==="relationships"&&!c.passed))advice.push("Review modeled relationship differences with the responsible engineer; do not infer the direction or cause of a cascade.");
    if(assessment.conditions.some(c=>c.id==="proximity"&&!c.passed))advice.push("Obtain fresh evidence near the declared reference; a value inside the illustrative operating envelope alone does not establish restoration.");
    if(assessment.conditions.some(c=>["curvature","transport"].includes(c.id)&&!c.passed))advice.push("Review the conditional curvature and coupling evidence; do not change a baseline or gain to suppress an advisory.");
    if(assessment.recoverySamplePass)advice.push("Record consecutive qualifying fresh observations and request explicit evaluator review; this is not operational restoration approval.");
    return advice;
  }
  function assess(config,entry){
    return G.assessRecoveryObservation(config,entry.sample,entry.sequence);
  }
  class RecoverySession{
    #monitor;#registry;#clock;#anchor;#alert;#commissioning;#initial;#opened;#receipts=[];#invalidReason="";#invalidatedAtSequence=null;
    constructor(monitor,registry,alertId,clock=()=>new Date().toISOString()){
      check(monitor instanceof M.Monitor,"Current in-memory synthetic monitoring run required");
      check(monitor.sync(),"Monitoring receipt is no longer current");
      const s=monitor.snapshot();
      check(s.state==="PAUSED","Pause a current run before starting recovery assessment");
      check(s.readings.length>0&&s.readings.length<s.maxReadings,"At least one fresh sample slot is required");
      const alert=s.alerts.find(a=>a.id===alertId);
      check(alert,"Select a recorded simulated advisory");
      check(registry&&typeof registry.referencesFor==="function","Regulatory registry required");
      this.#monitor=monitor;this.#registry=registry;this.#clock=clock;
      this.#commissioning=copy(s.commissioning);this.#anchor=s.readings.at(-1).sequence;this.#alert=copy(alert);
      const policy=this.#commissioning.config.recoveryPolicy;
      check(policy?.version==="SYNTHETIC-RECOVERY-1.0"&&policy.referenceProximity==="1/4"&&policy.consecutiveReadings===3,"Recovery policy missing or not recognized");
      check(JSON.stringify(registry.referencesFor(this.#commissioning.config.profileId))===JSON.stringify(this.#commissioning.regulatory),"Recovery registry differs from commissioning registry");
      this.#initial={sequence:this.#anchor,assessment:assess(this.#commissioning.config,s.readings.at(-1))};
      this.#opened=this.#now();
    }
    #now(){const t=this.#clock();check(typeof t==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(t)&&Number.isFinite(Date.parse(t)),"Invalid display clock");return t;}
    belongsTo(monitor){return this.#monitor===monitor;}
    invalidate(reason="Monitoring run was replaced; assessment is historical."){
      if(!this.#invalidReason){this.#invalidReason=reason;this.#invalidatedAtSequence=this.#monitor.snapshot().readings.at(-1)?.sequence??this.#anchor;}
    }
    snapshot(){
      const current=this.#monitor.sync(),s=this.#monitor.snapshot();
      if(!current)this.invalidate("Commissioning receipt withdrawn or replaced; assessment is historical.");
      const config=this.#commissioning.config,policy=config.recoveryPolicy;
      const initialAdvisoryAssessment=assess(config,this.#alert.observation);
      // Only observations acquired after opening this assessment can meet the gate.
      // Recompute all from raw evidence, maintain trailing streak and preserve failures.
      const lastSequence=this.#invalidatedAtSequence??s.readings.at(-1)?.sequence??this.#anchor;
      const fresh=s.readings.filter(e=>e.sequence>this.#anchor&&e.sequence<=lastSequence).map(e=>({
        sequence:e.sequence,timestamp:e.timestamp,scenario:e.scenario,observation:copy(e.sample),assessment:assess(config,e)
      }));
      let streak=0;
      for(const e of fresh)streak=e.assessment.recoverySamplePass?streak+1:0;
      const last=fresh.at(-1),latest=last?.assessment||this.#initial.assessment;
      const liveGate=!this.#invalidReason&&s.state!=="RUNNING"&&!!last&&streak>=policy.consecutiveReadings;
      const lastReceipt=this.#receipts.at(-1)||null;
      const currentReceipt=liveGate&&lastReceipt?.lastSequence===lastSequence?lastReceipt:null;
      const state=this.#invalidReason?"HISTORICAL_INVALIDATED":
        currentReceipt?"REEVALUATION_RECORDED":s.state==="RUNNING"?"PAUSE_FOR_REVIEW":
        !last?"AWAITING_FRESH_EVIDENCE":!last.assessment.valid?"DATA_QUALITY_WITHHELD":
        !last.assessment.recoverySamplePass?"RECOVERY_CONDITIONS_NOT_MET":
        liveGate?"READY_FOR_SYNTHETIC_REEVALUATION":"OBSERVING_CONSECUTIVE_EVIDENCE";
      const regulatory=this.#registry.referencesFor(config.profileId,["response","recovery"]);
      return copy({state,invalidReason:this.#invalidReason||null,monitorState:s.state,canSample:!this.#invalidReason&&s.state==="PAUSED"&&s.readings.length<s.maxReadings,
        currentGate:liveGate,openedAt:this.#opened,anchorSequence:this.#anchor,lastSequence,
        alert:this.#alert,advisoryAssessment:initialAdvisoryAssessment,openingAssessment:this.#initial,
        latest,requiredConsecutive:policy.consecutiveReadings,consecutivePassing:streak,fresh,commissioning:this.#commissioning,
        advisoryGuidance:guidance(latest),regulatory,receipts:this.#receipts,currentReceipt,
        remainingSampleSlots:s.maxReadings-lastSequence,actualTelemetry:false,automaticControl:false,automaticFiling:false,
        operationalRestorationAuthorized:false,actualServiceCapabilityDetermined:false,clockTrust:"UNTRUSTED_LOCAL_UTC",limitations:LIMITATION});
    }
    issue(reviewed,expectedSequence){
      check(reviewed===true,"Explicit evaluator review is required");
      const s=this.snapshot();
      check(s.currentGate,"Fresh recovery evidence or current paused receipt does not satisfy the gate");
      check(expectedSequence===s.lastSequence,"Review must bind the latest evidence sequence");
      if(s.currentReceipt)return s.currentReceipt;
      const evidence=s.fresh.slice(-s.requiredConsecutive);
      check(evidence.length===s.requiredConsecutive&&evidence.every(x=>x.assessment.recoverySamplePass),"Consecutive fresh evidence missing");
      const receipt={status:"SYNTHETIC_REEVALUATION_CONDITIONS_MET",issuedAt:this.#now(),alertId:s.alert.id,anchorSequence:s.anchorSequence,
        lastSequence:s.lastSequence,profile:s.commissioning.config.profileId,revision:s.commissioning.revision,
        reviewed:true,policy:s.commissioning.config.recoveryPolicy,evidence,latestCapability:s.latest.capability,
        regulatory:s.regulatory,operationalRestorationAuthorized:false,actualServiceCapabilityDetermined:false,automaticFiling:false,limitations:LIMITATION};
      this.#receipts.push(receipt);
      return copy(receipt);
    }
    report(){return this.snapshot();}
  }
  return Object.freeze({RECOVERY_SCENARIOS,RecoverySession});
});
