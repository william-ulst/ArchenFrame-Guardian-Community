/* GCP03: CCP-inspired temporal diagnostic; exact UCS remains authoritative. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./commissioning-core.js"),require("./ccp-calibration.js"));
  else root.GuardianCCP=factory(root.GuardianCommissioning,root.GuardianCCPCalibration);
})(typeof globalThis!=="undefined"?globalThis:this,function(G,C){
  "use strict";
  const VERSION="GCP03-SYNTHETIC-TEMPORAL-1.0";
  const LIMITATION="Experimental synthetic statistical priority only. Original exact UCS advisories remain visible; review is not clearance, restoration, causal attribution, live monitoring or operational authorization.";
  const STATES=Object.freeze({
    WARMUP:"Warming up — one valid synthetic predecessor required",
    NO_TEMPORAL_ESCALATION:"No current temporal escalation",
    STATISTICAL_PRIORITY:"Temporal deviation — priority review",
    HARD_LIMIT_PRIORITY:"Exact operating-limit evidence — priority review",
    RECOVERY_REVIEW:"Recovery review — memory advisory retained",
    DATA_QUALITY_WITHHELD:"Temporal assessment withheld — invalid evidence",
    CALIBRATION_WITHHELD:"Temporal assessment withheld — uncalibrated configuration",
    NUMERIC_WITHHELD:"Temporal assessment withheld — outside numeric evaluation envelope",
    SEQUENCE_WITHHELD:"Temporal assessment withheld — unexpected sequence"
  });
  // Deliberate numeric eligibility bound for this synthetic demonstration, not a physical or regulatory limit.
  const MAX_ABS_NORMALIZED=4;
  const clone=x=>JSON.parse(JSON.stringify(x)),mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
  const mx=x=>Math.max(...x.map(Math.abs)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function number(q){
    if(typeof q!=="string"||!/^-?\d+(?:\/[1-9]\d*)?$/.test(q))throw Error("Invalid normalized rational");
    const [a,b="1"]=q.split("/"),value=Number(a)/Number(b);
    if(!Number.isFinite(value))throw Error("Nonfinite normalized rational");
    return value;
  }
  function canonical(value){
    if(Array.isArray(value))return value.map(canonical);
    if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
    return value;
  }
  const key=x=>JSON.stringify(canonical(x));
  function eligible(config){
    if(!config||!Object.hasOwn(G.PROFILES,config.profileId)||!Object.hasOwn(C.profiles,config.profileId))return false;
    const expected=G.createConfig("nominal",config.profileId);
    expected.optionalExclusion=G.EXCLUSION_REASON;
    return key(expected)===key(config);
  }
  function subsetScore(f,scales,indices){return Math.max(...indices.map(j=>f[j]/scales[j]));}
  class Tracker{
    #config;#cal;#L;#allowed;#seq=0;#prev=null;#acc=[];#cAcc=[];#meanAcc=0;#energy=0;#state="IDLE";#quiet=0;#prevLevel=null;
    constructor(config){
      this.#config=clone(config);
      this.#allowed=eligible(this.#config);
      this.#cal=this.#allowed?C.profiles[config.profileId]:null;
      if(this.#allowed){
        const ev=G.evaluate(this.#config);
        if(!ev.mathematicalReady)throw Error("Calibration requires a mathematically ready canonical configuration");
        this.#L=ev.L.map(row=>row.map(number));
      }
      this.#reset();
    }
    #reset(){
      this.#prev=null;
      this.#acc=Array(this.#config.graph?.nodes?.length||0).fill(0);
      this.#cAcc=this.#acc.slice();this.#meanAcc=0;this.#energy=0;this.#state="IDLE";this.#quiet=0;this.#prevLevel=null;
    }
    #base(state,hard,raw,extra={}){
      return {version:VERSION,calibrationVersion:C.version,profile:this.#config.profileId,sequence:this.#seq,
        state,description:STATES[state],priority:hard||state==="STATISTICAL_PRIORITY",rawTemporalAdvisory:raw,
        recoveryReview:state==="RECOVERY_REVIEW",hardLimitPriority:hard,exactUCSUnchanged:true,
        temporalEvidenceAvailable:typeof raw==="boolean",synthetic:true,operationalAuthorization:false,
        automaticControl:false,liveMonitoring:false,limitations:LIMITATION,...extra};
    }
    advance(result,sequence){
      const hard=!!(result?.valid&&result.nodes.some(v=>v.operatingStatus!=="WITHIN_DEMO_LIMIT"));
      if(!Number.isSafeInteger(sequence)||sequence!==this.#seq+1){
        this.#reset();return this.#base("SEQUENCE_WITHHELD",hard,null,{reason:"Sequence is not the next synthetic reading; history reset."});
      }
      this.#seq=sequence;
      if(!result?.valid){
        this.#reset();return this.#base("DATA_QUALITY_WITHHELD",false,null,{reason:"Exact input assessment was withheld; temporal memory reset."});
      }
      if(!this.#allowed){
        this.#reset();return this.#base(hard?"HARD_LIMIT_PRIORITY":"CALIBRATION_WITHHELD",hard,null,{reason:"No approved synthetic calibration for this exact graph, mapping and policy."});
      }
      let x;
      try{
        const expected=this.#config.measurements.filter(m=>m.mandatory).sort((a,b)=>a.node-b.node);
        if(result.nodes.length!==expected.length||result.nodes.some((m,i)=>m.id!==expected[i].id||m.node!==i))throw Error("Unexpected exact measurement ordering");
        x=result.nodes.map(n=>number(n.normalized));
        if(x.some(v=>Math.abs(v)>MAX_ABS_NORMALIZED))throw Error("Outside bounded numeric demonstration input");
      }catch(e){
        this.#reset();return this.#base(hard?"HARD_LIMIT_PRIORITY":"NUMERIC_WITHHELD",hard,null,{reason:e.message});
      }
      const cal=this.#cal,n=x.length,prev=this.#prev,zero=()=>Array(n).fill(0);
      const r=prev?x.map((v,i)=>v-dot(cal.b.coef[i],[1,...prev])):zero();
      const rs=r.map((v,i)=>v/cal.b.scale[i]);
      const c=this.#L.map(row=>dot(row,x)),cr=this.#L.map(row=>dot(row,r));
      this.#acc=this.#acc.map((v,i)=>C.gamma*v+(1-C.gamma)*rs[i]);
      this.#cAcc=this.#cAcc.map((v,i)=>C.gamma*v+(1-C.gamma)*cr[i]);
      this.#meanAcc=C.gamma*this.#meanAcc+(1-C.gamma)*mean(rs);
      this.#energy=C.varianceGamma*this.#energy+(1-C.varianceGamma)*mean(rs.map(v=>v*v));
      const f=[prev?mx(rs):0,Math.abs(mean(x)),mx(this.#acc),Math.abs(this.#meanAcc),Math.sqrt(this.#energy),
        Math.sqrt(mean(x.map(v=>(v-mean(x))**2))),mx(c),mx(cr),mx(this.#cAcc)];
      this.#prev=x.slice();
      if(f.some(v=>!Number.isFinite(v))){
        this.#reset();return this.#base(hard?"HARD_LIMIT_PRIORITY":"NUMERIC_WITHHELD",hard,null,{reason:"Nonfinite feature; temporal memory reset."});
      }
      const joint=subsetScore(f,cal.scales,[0,1,2,3,4,5,6,7,8]);
      const level=subsetScore(f,cal.scales,cal.recoveryE.level),instant=subsetScore(f,cal.scales,cal.recoveryE.instant);
      const quietNow=instant<=cal.recoveryE.instantClear&&level<=cal.recoveryE.levelClear;
      const currentAnomaly=instant>cal.recoveryE.instantEntry||level>cal.recoveryE.levelEntry;
      const inward=this.#state==="ESCALATED"&&this.#prevLevel!==null&&this.#prevLevel>cal.recoveryE.levelEntry&&level<=cal.recoveryE.levelClear&&!hard;
      this.#prevLevel=level;
      const raw=hard||(!!prev&&joint>cal.thresholdE);
      let state="NO_TEMPORAL_ESCALATION",reason="Current temporal score does not establish an escalation";
      if(hard){this.#state="ESCALATED";this.#quiet=0;state="HARD_LIMIT_PRIORITY";reason="Exact limit evidence cannot be demoted";}
      else if(!raw){this.#state="IDLE";this.#quiet=0;if(!prev){state="WARMUP";reason="First valid reading after start or quality reset";}}
      else if(this.#state==="IDLE"){this.#state="ESCALATED";this.#quiet=0;state="STATISTICAL_PRIORITY";reason="New temporal advisory";}
      else if(this.#state==="ESCALATED"){
        this.#quiet=quietNow?this.#quiet+1:0;
        if(inward||this.#quiet>=C.quietCount){this.#state="RECOVERY_REVIEW";this.#quiet=0;state="RECOVERY_REVIEW";reason=inward?"Inward return to calibrated level; original temporal evidence retained":"Consecutive quiet current evidence; original temporal evidence retained";}
        else{state="STATISTICAL_PRIORITY";reason="Continuing temporal advisory";}
      }else if(this.#state==="RECOVERY_REVIEW"){
        if(currentAnomaly){this.#state="ESCALATED";this.#quiet=0;state="STATISTICAL_PRIORITY";reason="New current evidence during recovery review";}
        else{state="RECOVERY_REVIEW";reason="Lingering temporal evidence, retained for review";}
      }
      // Never alter the exact UCS result, even while classifying a statistical review.
      return this.#base(state,hard,raw,{reason,featureScores:f,featureNames:C.featureNames.slice(),
        jointScore:joint,jointThreshold:cal.thresholdE,instantScore:instant,instantEntry:cal.recoveryE.instantEntry,
        levelScore:level,levelClear:cal.recoveryE.levelClear,quietConsecutive:this.#quiet,temporalPredecessor:!!prev});
    }
  }
  return Object.freeze({VERSION,STATES,LIMITATION,MAX_ABS_NORMALIZED,eligible,Tracker});
});
