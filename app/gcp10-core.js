/* GCP10 consolidates the frozen GCP09B research runtime. Synthetic only.
 * Batch-prefix evaluation is causal and bounded to 48-reading epochs.
 */
(function(root,factory){
 if(typeof module==="object"&&module.exports)module.exports=factory(require("./commissioning-core.js"),require("./ccp-core.js"),require("./gcp10-calibration.js"));
 else root.GuardianGCP10=factory(root.GuardianCommissioning,root.GuardianCCP,root.GuardianGCP10Calibration);
})(typeof globalThis!=="undefined"?globalThis:this,function(G,C,K){
 "use strict";
 const VERSION="GCP10-CONSOLIDATED-REVIEW-1.0",T=48,GAMMA=.72,VAR_GAMMA=.68,QUIET_COUNT=2;
 const HORIZONS=[1,2,5,9],LAGS=6,LEAK=.90,DRIFT=.5;
 const ANCHOR_LAGS=3,RETURN_RATIO=.55,MIN_PEAK_SIGMA=2,RESET_CLEAN=2,VRESET=8;
 const LIMITATION="Synthetic research candidate, 48-consecutive-sample epochs. Priority and review are not safety clearance. No control, live telemetry, delivery, or operational authorization. New Lean proof compilation is pending.";
 const assert=(ok,msg="Runtime invariant failed")=>{if(!ok)throw Error(msg);};
 const clone=x=>JSON.parse(JSON.stringify(x)),mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
 const mx=x=>Math.max(...x.map(Math.abs)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 function scoreVAR(m,prev,cur){if(!prev)return 0;return Math.max(...cur.map((v,i)=>Math.abs(v-dot(m.coef[i],[1,...prev]))/m.scale[i]));}
function getFeatures(seq,varModel,L){
 const n=seq[0].length,zero=()=>Array(n).fill(0);
 let acc=zero(),cAcc=zero(),meanAcc=0,energy=0;
 return seq.map((x,t)=>{
   const r=t?x.map((v,i)=>v-dot(varModel.coef[i],[1,...seq[t-1]])):zero();
   const rs=r.map((v,i)=>v/varModel.scale[i]);
   const c=L.map(row=>dot(row,x));
   const cr=L.map(row=>dot(row,r));
   acc=acc.map((v,i)=>GAMMA*v+(1-GAMMA)*rs[i]);
   cAcc=cAcc.map((v,i)=>GAMMA*v+(1-GAMMA)*cr[i]);
   meanAcc=GAMMA*meanAcc+(1-GAMMA)*mean(rs);
   energy=VAR_GAMMA*energy+(1-VAR_GAMMA)*mean(rs.map(v=>v*v));
   // The first sample has no innovation; warmup policy matches B for time-dependent features.
   return [t?mx(rs):0,Math.abs(mean(x)),mx(acc),Math.abs(meanAcc),Math.sqrt(energy),Math.sqrt(mean(x.map(v=>(v-mean(x))**2))),mx(c),mx(cr),mx(cAcc)];
 });
}

function subsetScore(f,scales,indices){return Math.max(...indices.map(j=>f[j]/scales[j]));}

function recoveryMachine(seq,feats,scales,cal,rawName,fast){
 let state="IDLE",quiet=0,prevLevel=null;
 return seq.map((base,t)=>{
   const level=subsetScore(feats[t],scales,cal.level),instant=subsetScore(feats[t],scales,cal.instant);
   const raw=base[rawName],hard=base.A;
   const quietNow=instant<=cal.instantClear&&level<=cal.levelClear;
   const currentAnomaly=instant>cal.instantEntry||level>cal.levelEntry;
   const inward=fast&&state==="ESCALATED"&&prevLevel!==null&&prevLevel>cal.levelEntry&&level<=cal.levelClear&&!hard;
   prevLevel=level;
   let escalated=false,reviewed=false;
   if(hard){state="ESCALATED";quiet=0;escalated=true;}
   else if(!raw){state="IDLE";quiet=0;}
   else if(state==="IDLE"){state="ESCALATED";quiet=0;escalated=true;}
   else if(state==="ESCALATED"){
     quiet=quietNow?quiet+1:0;
     if(inward||quiet>=QUIET_COUNT){state="RECOVERY_REVIEW";quiet=0;reviewed=true;}
     else escalated=true;
   }else if(state==="RECOVERY_REVIEW"){
     if(currentAnomaly){state="ESCALATED";quiet=0;escalated=true;}
     else reviewed=true;
   }
   assert(!hard||escalated);assert(!reviewed||raw);assert(!reviewed||!escalated);
   return {escalated,reviewed};
 });
}

function scoreF(f,scales,len){return Math.max(...f.slice(0,len).map((v,j)=>v/scales[j]));}

function commonScores(seq,models){
 const y=seq.map(mean),out=[];let up=0,down=0;
 for(let t=0;t<y.length;t++){
  const z=models.map(m=>t<m.h+LAGS-1?null:(y[t]-dot(m.coef,[1,...Array.from({length:LAGS},(_,i)=>y[t-m.h-i])]))/m.scale);
  if(z[0]===null){up=0;down=0;}
  else{
   up=Math.max(0,LEAK*up+z[0]-DRIFT);
   down=Math.max(0,LEAK*down-z[0]-DRIFT);
  }
  // P uses independent causal predictions from different horizons. C accumulates
  // signed one-step residual; memory is bounded if normalized input is bounded.
  const P=Math.max(0,...z.slice(1).filter(v=>v!==null).map(Math.abs));
  const C=Math.max(up,down);
  assert(Number.isFinite(P)&&Number.isFinite(C));
  const zs=z.slice(1).filter(v=>v!==null);
  const signP=zs.length?Math.sign(zs.reduce((a,b)=>Math.abs(b)>Math.abs(a)?b:a)):0;
  out.push({P,C,signP,signC:Math.sign(up-down),z1:z[0]});
 }
 return out;
}
function baseScores(seq,old,L,models){
 const feats=getFeatures(seq,old.b,L),aux=commonScores(seq,models);
 return {feats,aux};
}

function recursive(model,history,steps){
 if(history.length<LAGS)return null;
 const seq=history.slice(-LAGS),pred=[];
 for(let k=0;k<steps;k++){
  const y=dot(model.coef,[1,...seq.slice(-LAGS).reverse()]);
  if(!Number.isFinite(y)||Math.abs(y)>4)return null;
  pred.push(y);seq.push(y);
 }
 return pred;
}

function recoverOverlay(seq,b,raw,combined,base,model,rec,mode){
 const y=seq.map(mean);let episode=null,state="IDLE",clean=0,checks=0;
 const output=[];
 for(let t=0;t<seq.length;t++){
  const row=raw[t],a=b.aux[t],v=y[t];
  const sign=a.P/row.normP>=a.C/row.normC?a.signP:a.signC;
  if(!row.common){
   clean++;
   if(clean>=RESET_CLEAN){episode=null;state="IDLE";}
  }else{
   clean=0;
   if(!episode){
    // Prior samples only; no knowledge of incident onset.
    const history=y.slice(0,t);
    if(history.length>=LAGS){
     const anchor=mean(history.slice(-ANCHOR_LAGS));
     const forecast=mode===2?recursive(model,history,T-t):null;
     if(mode===1||forecast){
      episode={start:t,anchor,forecast,sign:sign||Math.sign(v-anchor)||1,peak:0,previous:null,reviewDistance:null};
      state="ACTIVE";
     }
    }
   }
   if(episode){
    const h=t-episode.start,ref=mode===1?episode.anchor:episode.forecast[h];
    const bound=mode===1?rec.qLocal:rec.envelope[h];
    if(!Number.isFinite(ref)||!Number.isFinite(bound)){
     episode=null;state="IDLE"; // no demotion when the reference is unavailable
    }else{
     const d=v-ref,dist=Math.abs(d),prev=episode.previous;
     // Measured movement toward reference, and evidence of a directional
     // reversal relative to entry. Small fluctuations alone are insufficient.
     const inward=prev!==null&&dist<prev-Math.max(1e-9,.10*rec.qStep);
     const opposite=(a.z1!==null&&a.z1*episode.sign<0)||sign*episode.sign<0;
     episode.peak=Math.max(episode.peak,dist);
     const returned=dist<=Math.max(bound,RETURN_RATIO*episode.peak);
     const significant=episode.peak>=Math.max(MIN_PEAK_SIGMA*rec.sigma,bound);
     if(state==="ACTIVE"&&significant&&inward&&opposite&&returned&&!row.A){
      state="REVIEW";episode.reviewDistance=dist;
     }else if(state==="REVIEW"){
      // Fresh outward evidence beyond the return band (including an
      // opposite-sign overshoot) immediately ends the review. Near-reference
      // predictive memory alone remains review evidence, not clearance.
      const outward=prev!==null&&dist>prev+.10*rec.qStep;
      const freshMove=a.z1!==null&&Math.abs(a.z1)>1&&a.z1*d>0;
      if(row.A||(outward&&freshMove&&dist>Math.max(bound,episode.reviewDistance+rec.qStep))){
       state="ACTIVE";episode.sign=Math.sign(d)||sign||episode.sign;episode.peak=dist;
      }
     }
     episode.previous=dist;
    }
   }
  }
  const withheld=state==="REVIEW"&&!base[t].escalated&&!row.A&&row.common;
  const priority=combined[t].escalated&&!withheld;const review=row.raw&&!priority;
  assert(!row.A||priority);assert(!row.raw||priority||review);
  assert(!priority||combined[t].escalated);assert(!base[t].escalated||priority||!combined[t].escalated);
  if(combined[t].escalated&&!priority)assert(row.common&&!row.A&&!base[t].escalated);
  checks++;
  output.push({priority,review,demoted:combined[t].escalated&&!priority});
 }
 return {output,checks};
}

function monitor(seq,old,L,hardFlags,cal,rec,vcal){
 const b=baseScores(seq,old,L,cal.models),f=b.feats;
 const rows=seq.map((x,t)=>{
  const A=hardFlags[t];
  return {A,B:A||scoreVAR(old.b,t?seq[t-1]:null,x)>old.b.threshold,E:A||t>0&&scoreF(f[t],old.scales,9)>old.thresholdE,S:A||t>0&&scoreF(f[t],old.scales,6)>old.thresholdS};
 });
 const add=(name,raw,recCal)=>{
  const state=recoveryMachine(raw,f,old.scales,recCal,"raw",true);
  for(let t=0;t<rows.length;t++){
   rows[t][name]=state[t].escalated;rows[t][name+"review"]=state[t].reviewed;
   assert(!raw[t].raw||state[t].escalated||state[t].reviewed);
   assert(!raw[t].A||state[t].escalated);
  }
  return state;
 };
 add("F",rows.map(r=>({...r,raw:r.E})),old.recoveryE);
 add("W",rows.map(r=>({...r,raw:r.S})),old.recoveryS);
 for(const spec of [{id:"FP",graph:true,features:["P"]},{id:"FC",graph:true,features:["C"]},{id:"FPC",graph:true,features:["P","C"]},{id:"WPC",graph:false,features:["P","C"]}]){
  const threshold=cal.params[spec.id].threshold,recCal=spec.graph?old.recoveryE:old.recoveryS;
  const raw=rows.map((row,t)=>{
   const base=scoreF(f[t],old.scales,spec.graph?9:6)/(spec.graph?old.thresholdE:old.thresholdS);
   const common=Math.max(...spec.features.map(k=>b.aux[t][k]/cal.norm[k]));
   return {A:row.A,base:row.A||t>0&&base>threshold,common:t>0&&common>threshold,
    raw:row.A||t>0&&Math.max(base,common)>threshold,normP:cal.norm.P,normC:cal.norm.C};
  });
  const state=add(spec.id,raw,recCal);
  if(spec.features.length===2){
   const base=recoveryMachine(raw.map(r=>({A:r.A,raw:r.base})),f,old.scales,recCal,"raw",true);
   for(const mode of [1,2]){
    const name=(spec.graph?"F":"W")+"R"+mode;
    const o=recoverOverlay(seq,b,raw,state,base,cal.models[0],rec,mode);
    for(let t=0;t<rows.length;t++){
     rows[t][name]=o.output[t].priority;rows[t][name+"review"]=o.output[t].review;
     rows[t][name+"demoted"]=o.output[t].demoted;
    }
   }
   // Same frozen combined raw evidence and GCP08 priority as reference for both
   // candidate vector overlays. Added re-escalation uses only the existing VAR.
   const root=spec.graph?"F":"W";
   const base08=rows.map(r=>({priority:r[root+"R2"],review:r[root+"R2review"]}));
   for(const re of [false,true]){
    const name=root+"V"+(re?"R":"");
    const result=vectorRecovery(seq,old,L,raw,base08,vcal,spec.graph,re);
    for(let t=0;t<rows.length;t++){
     rows[t][name]=result[t].priority;rows[t][name+"review"]=result[t].review;
     rows[t][name+"demoted"]=result[t].demoted;rows[t][name+"reentered"]=result[t].reentered;
    }
    if(!re)for(const opposingOnly of [false,true]){
     const watchName=root+(opposingOnly?"Opp":"Watch");
     let remaining=0,lastReview=false;
     for(let t=0;t<rows.length;t++){
      const entered=result[t].reviewPhase&&!lastReview;
      let trigger=false;
      if(entered)remaining=8; // fixed clock, does not self-extend
      else if(remaining>0){
       // Do not use the large return impulse itself. The separate fresh
       // innovation channel remains armed for eight subsequent readings.
       const z=t?seq[t].map((v,j)=>(v-dot(old.b.coef[j],[1,...seq[t-1]]))/old.b.scale[j]):seq[t].map(()=>0);
       const opp=mx(z.map(v=>v-mean(z)));
       trigger=rows[t].B&&(!opposingOnly||opp>vcal.oppThreshold);
       remaining--;
      }
      lastReview=result[t].reviewPhase;
      const priority=result[t].priority||trigger;
      rows[t][watchName]=priority;rows[t][watchName+"review"]=(raw[t].raw||trigger)&&!priority;
      assert(!raw[t].A||priority);assert(!result[t].priority||priority);
      rows[t][watchName+"reentered"]=trigger&&!result[t].priority;
     }
    }
   }
  }
 }
 return rows;
}

function vecForecast(old,prior,steps){
 let x=prior.slice(),out=[];
 for(let h=0;h<steps;h++){
  x=old.b.coef.map(c=>dot(c,[1,...x]));
  if(x.some(v=>!Number.isFinite(v)||Math.abs(v)>4))return null;
  out.push(x);
 }
 return out;
}
const Lv=(L,x)=>L.map(r=>dot(r,x));

function vectorRecovery(seq,old,L,raw,base08,vc,graph,re){
 let ep=null,phase="IDLE",clean=0;const out=[];
 for(let t=0;t<seq.length;t++){
  const r=raw[t],orig=base08[t],innovation=t?seq[t].map((v,i)=>v-dot(old.b.coef[i],[1,...seq[t-1]])):seq[t].map(()=>0);
  const B=t>0&&scoreVAR(old.b,seq[t-1],seq[t])>old.b.threshold;
  let fresh=false,override=false;
  if(!ep&&orig.priority&&t>0){
   const f=vecForecast(old,seq[t-1],T-t);
   if(f){ep={start:t,pred:f,peakN:0,peakG:0,previousN:null,previousG:null,previous:null};phase="ACTIVE";clean=0;}
  }
  if(ep){
   const h=t-ep.start,ref=ep.pred[h],env=vc.envelope[h];
   if(!ref||!env||!Number.isFinite(env.node)||(graph&&!Number.isFinite(env.graph))){
    ep=null;phase="IDLE";clean=0;
   }else{
    const d=seq[t].map((v,i)=>v-ref[i]),dn=mx(d),dg=mx(Lv(L,d));
    const inwardN=ep.previousN!==null&&dn<ep.previousN-.10*vc.nodeStep;
    const inwardG=graph&&ep.previousG!==null&&dg<ep.previousG-.10*vc.graphStep;
    const inward=(inwardN||inwardG)&&ep.previous!==null&&dot(ep.previous,d.map((v,i)=>v-ep.previous[i]))<0;
    const within=dn<=env.node&&(!graph||dg<=env.graph);
    const significant=ep.peakN>env.node||(graph&&ep.peakG>env.graph);
    const outwardN=ep.previousN!==null&&dn>ep.previousN+.10*vc.nodeStep;
    const outwardG=graph&&ep.previousG!==null&&dg>ep.previousG+.10*vc.graphStep;
    // Strong current innovation moving outside a learned healthy reference
    // is distinct from large lagged prediction error on return.
    const aligned=dot(d,innovation)>0;
    const graphAligned=graph&&dot(Lv(L,d),Lv(L,innovation))>0;
    fresh=B&&!within&&((outwardN&&aligned)||(outwardG&&graphAligned));
    ep.peakN=Math.max(ep.peakN,dn);ep.peakG=Math.max(ep.peakG,dg);
    if(phase==="ACTIVE"&&significant&&within&&inward&&!r.A&&!fresh){
     phase="REVIEW";clean=0;
    }else if(phase==="REVIEW"){
     if(r.A||fresh||(!within&&((outwardN&&aligned)||(outwardG&&graphAligned)))){
      override=re&&fresh;phase="ACTIVE";clean=0;
      ep.peakN=dn;ep.peakG=dg;
     }
    }
    // After a prior alert, observe an actual quiet interval as review rather
    // than assuming that the next sample can never be a relapse.
    if(!r.raw){
     clean++;
     if(clean>=2&&phase==="ACTIVE"&&within)phase="REVIEW";
     if(clean>=VRESET&&!fresh){ep=null;phase="IDLE";clean=0;}
    }else clean=0;
    if(ep){ep.previousN=dn;ep.previousG=dg;ep.previous=d;}
   }
  }
  // A hard operating-limit priority is sacred. The underlying exact UCS raw
  // advisory is untouched; this modifies experimental statistical priority.
  const priority=r.A||override||(orig.priority&&phase!=="REVIEW");
  const retained=r.raw||override;
  const review=retained&&!priority;
  assert(!r.A||priority);assert(!retained||review||priority);
  assert(re||!priority||orig.priority);
  assert(!override||(re&&B&&fresh));
  out.push({priority,review,demoted:orig.priority&&!priority,reentered:override&&!orig.priority,reviewPhase:phase==="REVIEW"});
 }
 return out;
}
 // Evaluate exactly the research prefix; incoming exact operating-limit evidence
 // is injected rather than recomputed from rounded numeric values.
 function researchPrefix(profile,seq,L,hardFlags){
   const p=K.profiles[profile];
   assert(p&&seq.length>=1&&seq.length<=T&&hardFlags.length===seq.length);
   assert(seq.every(x=>x.length===L.length&&x.every(v=>Number.isFinite(v)&&Math.abs(v)<=4)));
   assert(hardFlags.every(v=>typeof v==="boolean"));
   return monitor(seq,p.old,L,hardFlags,p.forecast,p.recovery,p.vector);
 }
 function number(q){assert(typeof q==="string"&&/^-?\d+(?:\/[1-9]\d*)?$/.test(q),"Expected normalized rational");const [a,b="1"]=q.split("/");const v=Number(a)/Number(b);assert(Number.isFinite(v),"Nonfinite rational");return v;}
 class Tracker {
   #cfg;#eligible;#L;#seq=0;#epoch=1;#xs=[];#hard=[];
   constructor(cfg){
    this.#cfg=clone(cfg);this.#eligible=C.eligible(this.#cfg);
    if(this.#eligible){const e=G.evaluate(this.#cfg);assert(e.mathematicalReady);this.#L=e.L.map(row=>row.map(number));}
   }
   #reset(){this.#xs=[];this.#hard=[];this.#epoch++;}
   #result(state,hard,extra={}){
    return {version:VERSION,calibrationVersion:K.version,profile:this.#cfg.profileId,sequence:this.#seq,epoch:this.#epoch,epochReading:this.#xs.length,epochCap:T,
      state,priority:hard,hardLimitPriority:hard,rawAdvisory:null,recoveryReview:false,vectorOnlyPriority:null,renewedWatchPriority:false,statisticalEvidenceAvailable:false,
      synthetic:true,operationalAuthorization:false,automaticControl:false,liveMonitoring:false,exactUCSUnchanged:true,policy:"FWATCH_RECURRENCE_SENSITIVE",limitations:LIMITATION,...extra};
   }
   advance(result,sequence){
     const hard=!!(result?.valid&&result.nodes.some(n=>n.operatingStatus!=="WITHIN_DEMO_LIMIT"));
     if(!Number.isSafeInteger(sequence)||sequence!==this.#seq+1){this.#reset();return this.#result("SEQUENCE_WITHHELD",hard,{reason:"Nonconsecutive sample; history reset."});}
     this.#seq=sequence;
     if(!result?.valid){this.#reset();return this.#result("QUALITY_WITHHELD",false,{reason:"Exact evidence withheld; temporal history reset."});}
     if(!this.#eligible){this.#reset();return this.#result(hard?"HARD_LIMIT_PRIORITY":"CALIBRATION_WITHHELD",hard,{reason:"Only canonical, calibrated synthetic configurations eligible."});}
     try{
       const expected=this.#cfg.measurements.filter(m=>m.mandatory).sort((a,b)=>a.node-b.node);
       assert(result.nodes.length===expected.length&&result.nodes.every((n,i)=>n.id===expected[i].id&&n.node===i),"Unexpected measurement order");
       const vals=result.nodes.map(n=>number(n.normalized));assert(vals.every(v=>Math.abs(v)<=4),"Out of bounded synthetic numeric envelope");
       const epochReset=this.#xs.length===T;if(epochReset)this.#reset();
       this.#xs.push(vals);this.#hard.push(hard);
       const r=researchPrefix(this.#cfg.profileId,this.#xs,this.#L,this.#hard).at(-1);
       const state=hard?"HARD_LIMIT_PRIORITY":r.FWatch?"STATISTICAL_PRIORITY":r.FWatchreview?"RECOVERY_REVIEW":this.#xs.length===1?"WARMUP":"NO_TEMPORAL_ESCALATION";
       const evidence=!!(r.FWatch||r.FWatchreview);
       return this.#result(state,hard,{priority:r.FWatch,rawAdvisory:evidence,recoveryReview:r.FWatchreview,vectorOnlyPriority:r.FV,vectorOnlyReview:r.FVreview,renewedWatchPriority:!!r.FWatchreentered,
         priorCombinationPriority:r.FPC,gcp08Priority:r.FR2,statisticalEvidenceAvailable:true,epochReset,
         reason:epochReset?"New 48-reading calibration epoch; temporal memory reset.":hard?"Exact operating limit has priority.":r.FWatchreentered?"Fresh independent innovation in post-review watch.":r.FWatchreview?"Original statistical evidence retained for recovery review.":r.FWatch?"Consolidated statistical priority.":"No current consolidated priority; not clearance."});
     }catch(e){this.#reset();return this.#result(hard?"HARD_LIMIT_PRIORITY":"NUMERIC_WITHHELD",hard,{reason:e.message});}
   }
 }
 return Object.freeze({VERSION,LIMITATION,Tracker,researchPrefix});
});
