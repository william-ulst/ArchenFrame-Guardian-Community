/* Guardian ED04: shared environment-independent exact rational commissioning kernel.
 * Browser and Node consume the same code. Synthetic only; not formally verified software.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.GuardianCommissioning=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const clone=x=>JSON.parse(JSON.stringify(x));
  function requireOK(ok,message){if(!ok)throw new Error(message);}
  const abs=n=>n<0n?-n:n;
  function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b];}return a||1n;}
  class Q {
    constructor(n,d=1n){requireOK(d!==0n,"Zero denominator");if(d<0n){n=-n;d=-d;}const k=gcd(n,d);this.n=n/k;this.d=d/k;Object.freeze(this);}
    static read(s){requireOK(typeof s==="string"&&/^-?\d{1,24}(?:\/\d{1,24})?$/.test(s),"Expected bounded rational string");const [n,d="1"]=s.split("/");return new Q(BigInt(n),BigInt(d));}
    add(b){return new Q(this.n*b.d+b.n*this.d,this.d*b.d);}
    neg(){return new Q(-this.n,this.d);}
    sub(b){return this.add(b.neg());}
    mul(b){return new Q(this.n*b.n,this.d*b.d);}
    div(b){return new Q(this.n*b.d,this.d*b.n);}
    abs(){return new Q(abs(this.n),this.d);}
    le(b){return this.n*b.d<=b.n*this.d;}
    eq(b){return this.n===b.n&&this.d===b.d;}
    toString(){return this.d===1n?String(this.n):this.n+"/"+this.d;}
  }
  const z=()=>new Q(0n),one=()=>new Q(1n),max=(a,b)=>a.le(b)?b:a;
  const qsum=xs=>xs.reduce((a,b)=>a.add(b),z());
  const qmax=xs=>xs.reduce(max,z());
  const renderMatrix=m=>m.map(row=>row.map(String));
  function matrix(raw,n){
    requireOK(Array.isArray(raw)&&raw.length===n&&raw.every(r=>Array.isArray(r)&&r.length===n),"Matrix dimensions mismatch");
    return raw.map(r=>r.map(Q.read));
  }
  function matMul(a,b){
    return a.map(row=>b[0].map((_,j)=>qsum(row.map((v,k)=>v.mul(b[k][j])))));
  }
  function matVec(a,x){return a.map(row=>qsum(row.map((v,i)=>v.mul(x[i]))));}
  function same(a,b){return a.every((row,i)=>row.every((v,j)=>v.eq(b[i][j])));}
  function graph(raw){
    requireOK(raw&&Array.isArray(raw.nodes)&&raw.nodes.length>=2&&raw.nodes.length<=12&&new Set(raw.nodes).size===raw.nodes.length&&raw.nodes.every(x=>typeof x==="string"&&x.length>0&&x.length<=80),"Invalid declared graph nodes");
    const n=raw.nodes.length,L=Array.from({length:n},()=>Array.from({length:n},z));
    requireOK(Array.isArray(raw.edges)&&raw.edges.length>0&&raw.edges.length<=66,"Invalid edge inventory");
    const seen=new Set();
    for(const e of raw.edges){
      requireOK(Array.isArray(e)&&e.length===3&&Number.isSafeInteger(e[0])&&Number.isSafeInteger(e[1]),"Malformed edge");
      const [i,j,wraw]=e;requireOK(i>=0&&i<n&&j>=0&&j<n&&i!==j,"Invalid edge endpoint");
      const key=[Math.min(i,j),Math.max(i,j)].join(":");requireOK(!seen.has(key),"Duplicate undirected edge");seen.add(key);
      const w=Q.read(wraw);requireOK(z().le(w),"Negative graph weight");
      L[i][i]=L[i][i].add(w);L[j][j]=L[j][j].add(w);
      L[i][j]=L[i][j].sub(w);L[j][i]=L[j][i].sub(w);
    }
    return {L,n,d:qmax(L.map((r,i)=>r[i]))};
  }
  function certificate(rawGraph,Braw,Araw,graw){
    const {L,n,d}=graph(rawGraph),B=matrix(Braw,n),A=matrix(Araw,n),g=Q.read(graw);
    const LB=matMul(L,B),AL=matMul(A,L),rowSums=A.map(r=>qsum(r.map(x=>x.abs())));
    const matrixIdentity=same(LB,AL),nonnegativeGain=z().le(g),gainBound=nonnegativeGain&&rowSums.every(v=>v.le(g));
    return {passed:matrixIdentity&&gainBound,matrixIdentity,nonnegativeGain,gainBound,
      L:renderMatrix(L),LB:renderMatrix(LB),AL:renderMatrix(AL),rowSums:rowSums.map(String),
      degreeMax:String(d),gain:String(g),rowMax:String(qmax(rowSums))};
  }
  function curvature(rawGraph,state){
    const {L,n}=graph(rawGraph);requireOK(Array.isArray(state)&&state.length===n,"State length mismatch");
    return matVec(L,state.map(Q.read)).map(String);
  }
  function scalar(n,s){return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?s:"0"));}
  const SCENARIOS=Object.freeze({
    nominal:"Nominal declared mappings",
    unmapped:"Mandatory mapping absent",
    units:"Native unit mismatch",
    stale:"Stale measurement evidence",
    source:"Read-only source not established",
    identity:"Invalid matrix identity",
    gain:"Understated coupling gain"
  });
  const EXCLUSION_REASON="Synthetic spare is not assigned to this graph, is not mandatory, and is explicitly outside the reviewed demonstration scope.";
  const PROFILES=Object.freeze({
    power:"Power & Utilities",banking:"Banking & Finance",water:"Water & SCADA",
    telecom:"Telecommunications",industry:"Industry & Supply Chain",integrated:"Integrated Five-Domain Environment"
  });
  const objectives={
    power:"Keeping electricity flowing.",banking:"Maintaining reliable financial transactions.",
    water:"Maintaining reliable water services.",telecom:"Keeping communications available.",
    industry:"Maintaining production and essential supplies.",integrated:"Understanding potential cascading disruptions across all five domains."
  };
  // Each tuple is [id, name, native unit, nominal center, scale, uncertainty].
  // Values are deliberately invented; none are equipment settings, limits or regulatory thresholds.
  const profileRows={
    power:[["voltage","Distribution voltage","V","120","20","1"],["power","Delivered power","kW","100","20","1"],["frequency","Grid frequency","Hz","60","1","1/20"]],
    banking:[["requests","Transaction requests","tx/s","120","20","1"],["settlement","Completed settlements","tx/s","100","20","1"],["delay","Processing delay","ms","200","100","5"]],
    telecom:[["traffic","Offered traffic","packets/s","1000","200","10"],["delivery","Delivered traffic","packets/s","900","200","10"],["latency","Service latency","ms","40","20","1"]],
    industry:[["input","Incoming material","units/h","120","20","1"],["output","Completed production","units/h","100","20","1"],["dispatch","Dispatched supplies","units/h","80","20","1"]],
    integrated:[["power","Power: delivered power","kW","100","20","1"],["banking","Banking: completed transactions","tx/s","100","20","1"],["water","Water: distribution flow","L/s","100","20","1"],["telecom","Telecom: delivered traffic","packets/s","900","200","10"],["industry","Industry: completed production","units/h","100","20","1"]]
  };
  function createConfig(mode="nominal",profile="water"){
    requireOK(Object.hasOwn(SCENARIOS,mode),"Unknown synthetic scenario");
    requireOK(Object.hasOwn(PROFILES,profile),"Unknown synthetic profile");
    const c={
      profile:"water-synthetic-3-node",profileId:profile,profileName:PROFILES[profile],customerObjective:objectives[profile],
      scenario:mode,
      source:"Built-in synthetic telemetry (no live connector)",
      readOnly:true,
      recoveryPolicy:{version:"SYNTHETIC-RECOVERY-1.0",referenceProximity:"1/4",consecutiveReadings:3,model:"All required observation envelopes, not calibrated service capacity."},
      monitoringPolicy:{version:"SYNTHETIC-LIMIT-1.0",absoluteNormalizedLimit:"1",reference:"Exact declared nominal center (not a measured baseline)",purpose:"Demonstration only; not calibrated, approved site limits or regulatory criteria."},
      graph:{nodes:["Storage level","Discharge pressure","Distribution flow"],edges:[[0,1,"1"],[1,2,"1"]]},
      measurements:[
        {id:"level",name:"Reservoir level",node:0,mandatory:true,unit:"m",expectedUnit:"m",center:"5",scale:"1",uncertainty:"1/20",evidence:"current",source:"SIM-LEVEL"},
        {id:"pressure",name:"Pump discharge pressure",node:1,mandatory:true,unit:"psi",expectedUnit:"psi",center:"50",scale:"10",uncertainty:"1/2",evidence:"current",source:"SIM-PRESSURE"},
        {id:"flow",name:"Distribution flow",node:2,mandatory:true,unit:"L/s",expectedUnit:"L/s",center:"100",scale:"20",uncertainty:"1",evidence:"current",source:"SIM-FLOW"},
        {id:"spare",name:"Unassigned synthetic spare",node:null,mandatory:false,unit:"unknown",expectedUnit:null,center:null,scale:null,uncertainty:null,evidence:"unmapped",source:"SIM-SPARE"}
      ],
      optionalExclusion:null,
      couplings:[
        {id:"identity",name:"Observation transport",mandatory:true,B:scalar(3,"1"),A:scalar(3,"1"),g:"1",scope:"Exact identity transport of the normalized synthetic observation vector."},
        {id:"attenuation",name:"Bounded linear response",mandatory:true,B:scalar(3,"1/2"),A:scalar(3,"1/2"),g:"1/2",scope:"Illustrative half-scale linear transport; not calibrated water physics."}
      ]
    };
    if(profile!=="water"){
      const rows=profileRows[profile],n=rows.length;
      c.profile=profile+"-synthetic-"+n+"-node";
      c.graph={nodes:rows.map(r=>r[1]),edges:[]};
      if(profile==="integrated"){
        for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)c.graph.edges.push([i,j,"1"]);
      }else for(let i=0;i<n-1;i++)c.graph.edges.push([i,i+1,"1"]);
      c.measurements=[...rows.map(([id,name,unit,center,scale,uncertainty],node)=>({id,name,node,mandatory:true,unit,expectedUnit:unit,center,scale,uncertainty,evidence:"current",source:"SIM-"+id.toUpperCase()})),c.measurements.at(-1)];
      c.couplings[0].B=c.couplings[0].A=scalar(n,"1");
      c.couplings[1].B=c.couplings[1].A=scalar(n,"1/2");
      // Keep matrices independent, including when deliberately creating a failed certificate.
      c.couplings=c.couplings.map(clone);
      c.couplings[1].scope="Illustrative half-scale linear transport; not calibrated "+PROFILES[profile]+" dynamics.";
    }
    const n=c.graph.nodes.length;
    if(mode==="unmapped")c.measurements[1].node=null;
    if(mode==="units")c.measurements[1].unit=profile==="water"?"kPa":"incompatible-unit";
    if(mode==="stale")c.measurements[2].evidence="stale";
    if(mode==="source")c.readOnly=false;
    if(mode==="identity")c.couplings[1].A=scalar(n,"0");
    if(mode==="gain")c.couplings[1].g="1/4";
    return c;
  }
  function evaluate(config){
    try{
      const {L,n,d}=graph(config.graph);
      requireOK(Array.isArray(config.measurements)&&config.measurements.length>0&&config.measurements.length<=48,"Invalid measurement inventory");
      requireOK(Array.isArray(config.couplings)&&config.couplings.length>0&&config.couplings.length<=24,"Invalid coupling inventory");
      requireOK(new Set(config.measurements.map(x=>x.id)).size===config.measurements.length,"Duplicate measurement ID");
      requireOK(new Set(config.couplings.map(x=>x.id)).size===config.couplings.length,"Duplicate coupling ID");
      const requiredNodes=new Map(),normalized=[];
      const rows=config.measurements.map(m=>{
        const errors=[];
        requireOK(typeof m.id==="string"&&m.id.length>0&&typeof m.mandatory==="boolean","Malformed measurement identity");
        if(m.mandatory===false&&m.id==="spare"&&config.optionalExclusion===EXCLUSION_REASON){
          return {id:m.id,status:"EXCLUDED",reasons:[EXCLUSION_REASON],normalizedUncertainty:null};
        }
        if(!Number.isSafeInteger(m.node)||m.node<0||m.node>=n)errors.push("No declared graph mapping");
        if(typeof m.expectedUnit!=="string"||m.unit!==m.expectedUnit)errors.push("Native unit not certified");
        if(m.evidence!=="current")errors.push("Current synthetic evidence not established");
        if(typeof m.source!=="string"||!m.source.startsWith("SIM-"))errors.push("Synthetic source not established");
        let nu=null;
        try{
          Q.read(m.center);const scale=Q.read(m.scale),error=Q.read(m.uncertainty);
          requireOK(z().le(error)&&z().le(scale)&&!scale.eq(z()),"Invalid uncertainty or scale");
          nu=error.div(scale);
        }catch(e){errors.push("Normalization or uncertainty unavailable");}
        if(!errors.length){
          normalized.push(nu);
          if(m.mandatory)requiredNodes.set(m.node,(requiredNodes.get(m.node)||0)+1);
        }
        return {id:m.id,status:errors.length?"BLOCKED":"MAPPED",reasons:errors,normalizedUncertainty:errors.length?null:String(nu)};
      });
      const mandatoryCoverage=Array.from({length:n},(_,i)=>(requiredNodes.get(i)||0)===1).every(Boolean);
      const unmapped=rows.filter(r=>r.status==="BLOCKED");
      const sourceReady=config.readOnly===true;
      const mappingsReady=unmapped.length===0&&mandatoryCoverage&&normalized.length>=n&&sourceReady;
      const u=qmax(normalized),rawBound=new Q(2n).mul(u).mul(d);
      const couplingRows=config.couplings.map(c=>{
        requireOK(typeof c.id==="string"&&c.id.length>0&&c.mandatory===true,"Only explicitly required selected couplings supported");
        let cert,reason=null;
        try{cert=certificate(config.graph,c.B,c.A,c.g);}catch(e){reason=e.message;}
        const passed=!!cert?.passed;
        return {id:c.id,passed,certificate:cert||null,reason:reason||(!passed?"Exact certificate conditions failed":null),
          transportBound:passed&&mappingsReady?String(Q.read(c.g).mul(rawBound)):null};
      });
      const mathematicalReady=mappingsReady&&couplingRows.every(r=>r.passed);
      const blockers=[];
      if(!sourceReady)blockers.push("Read-only synthetic source declaration not established");
      if(!mandatoryCoverage)blockers.push("Every graph node needs exactly one valid mandatory measurement");
      if(unmapped.length)blockers.push(unmapped.length+" measurement(s) unresolved; mandatory measurements cannot be excluded");
      if(couplingRows.some(r=>!r.passed))blockers.push("One or more selected coupling certificates failed");
      return {valid:true,sourceReady,mappingsReady,mandatoryCoverage,mathematicalReady,blockers,
        measurements:rows,couplings:couplingRows,L:renderMatrix(L),degreeMax:String(d),uniformUncertainty:mappingsReady?String(u):null,measurementCurvatureBound:mappingsReady?String(rawBound):null};
    }catch(e){return {valid:false,sourceReady:false,mappingsReady:false,mandatoryCoverage:false,mathematicalReady:false,blockers:[e.message],measurements:[],couplings:[],L:null,degreeMax:null,uniformUncertainty:null,measurementCurvatureBound:null};}
  }
  // Convert declared normalized offsets to native rational values using the same Q arithmetic.
  function syntheticObservation(config,offsets,sequence){
    const rows=config.measurements.filter(m=>m.mandatory);
    requireOK(Array.isArray(offsets)&&offsets.length===config.graph.nodes.length,"Offset length mismatch");
    requireOK(Number.isSafeInteger(sequence)&&sequence>0,"Invalid sample sequence");
    return {synthetic:true,sequence,source:config.source,measurements:rows.map(m=>({
      id:m.id,unit:m.unit,source:m.source,evidence:"current",
      value:String(Q.read(m.center).add(Q.read(m.scale).mul(Q.read(offsets[m.node]))))
    }))};
  }
  // The approved center is an exact reference, not a noisy measured baseline.
  // For each observed x: |L(x-true)|_infinity <= 2ud. Strict comparison only.
  function analyzeObservation(config,sample,expectedSequence){
    const result={valid:false,classification:"DATA_QUALITY_WITHHELD",reasons:[],nodes:[],edges:[],couplings:[],
      curvature:null,curvatureBound:null,observedMaxCurvature:null,observedCommonMode:null,
      affectedRelationships:[],tags:["availability","response"]};
    try{
      const evaluation=evaluate(config);
      requireOK(evaluation.mathematicalReady,"Configuration no longer meets commissioning requirements");
      const policy=config.monitoringPolicy;
      requireOK(policy&&policy.version==="SYNTHETIC-LIMIT-1.0"&&policy.absoluteNormalizedLimit==="1","Unrecognized demonstration operating-limit policy");
      const limit=Q.read(policy.absoluteNormalizedLimit),{L,n}=graph(config.graph);
      requireOK(sample&&sample.synthetic===true&&sample.source===config.source,"Synthetic source mismatch");
      requireOK(Number.isSafeInteger(expectedSequence)&&expectedSequence>0&&sample.sequence===expectedSequence,"Missing, duplicate or out-of-order sample sequence");
      requireOK(Array.isArray(sample.measurements)&&sample.measurements.length<=48,"Invalid sample inventory");
      const required=config.measurements.filter(m=>m.mandatory),inventory=new Map();
      for(const m of sample.measurements){
        requireOK(m&&typeof m.id==="string","Malformed sample measurement");
        requireOK(!inventory.has(m.id),"Duplicate sample measurement: "+m.id);
        requireOK(required.some(r=>r.id===m.id),"Unmapped or excluded sample measurement: "+m.id);
        inventory.set(m.id,m);
      }
      const x=Array(n),u=Array(n),native=Array(n),byNode=Array(n);
      for(const m of required){
        const value=inventory.get(m.id);
        requireOK(value,"Missing mandatory sample: "+m.id);
        requireOK(value.unit===m.expectedUnit,"Native unit mismatch: "+m.id);
        requireOK(value.source===m.source,"Measurement source mismatch: "+m.id);
        requireOK(value.evidence==="current","Stale or unavailable measurement: "+m.id);
        const y=Q.read(value.value),center=Q.read(m.center),scale=Q.read(m.scale);
        x[m.node]=y.sub(center).div(scale);u[m.node]=Q.read(m.uncertainty).div(scale);
        native[m.node]=String(y);byNode[m.node]=m;
      }
      const curv=matVec(L,x),bound=Q.read(evaluation.measurementCurvatureBound);
      const greater=(a,b)=>!a.le(b);
      const nodes=byNode.map((m,i)=>{
        const magnitude=x[i].abs(),low=max(z(),magnitude.sub(u[i])),high=magnitude.add(u[i]);
        const operatingStatus=greater(low,limit)?"LIMIT_EXCEEDED":greater(high,limit)?"LIMIT_UNCERTAIN":"WITHIN_DEMO_LIMIT";
        return {id:m.id,name:m.name,node:i,unit:m.unit,nativeValue:native[i],normalized:String(x[i]),uncertainty:String(u[i]),
          curvature:String(curv[i]),curvatureBeyondBound:greater(curv[i].abs(),bound),limit:String(limit),
          absoluteInterval:[String(low),String(high)],operatingStatus};
      });
      const edges=config.graph.edges.map(([i,j,w])=>{
        const weight=Q.read(w),difference=x[i].sub(x[j]).abs(),uncertainty=u[i].add(u[j]);
        const weightedDifference=weight.mul(difference),weightedUncertainty=weight.mul(uncertainty);
        return {from:i,to:j,fromName:config.graph.nodes[i],toName:config.graph.nodes[j],weight:w,
          weightedDifference:String(weightedDifference),weightedUncertainty:String(weightedUncertainty),
          beyondUncertainty:greater(weightedDifference,weightedUncertainty)};
      });
      const couplingResults=config.couplings.map(c=>{
        const B=matrix(c.B,n),A=matrix(c.A,n),left=matVec(L,matVec(B,x)),right=matVec(A,curv);
        requireOK(left.every((v,i)=>v.eq(right[i])),"Transport identity failed at current observation");
        const errorBound=Q.read(c.g).mul(bound);
        return {id:c.id,name:c.name,transformedCurvature:left.map(String),gain:c.g,
          observedMax:String(qmax(left.map(v=>v.abs()))),errorBound:String(errorBound),
          beyondBound:left.some(v=>greater(v.abs(),errorBound)),identityHolds:true};
      });
      const maxCurv=qmax(curv.map(v=>v.abs())),relationship=greater(maxCurv,bound),exceeded=nodes.some(v=>v.operatingStatus==="LIMIT_EXCEEDED"),
        uncertain=nodes.some(v=>v.operatingStatus==="LIMIT_UNCERTAIN"),edgeEvidence=edges.some(v=>v.beyondUncertainty);
      // Edge evidence alone can establish a modeled relationship difference even when the
      // global conservative curvature bound withholds a nonzero-curvature conclusion.
      const rel=relationship||edgeEvidence;
      const classification=rel&&exceeded?"RELATIONSHIP_AND_LIMIT_EXCEEDED":exceeded?"OPERATING_LIMIT_EXCEEDED":
        rel&&uncertain?"RELATIONSHIP_AND_LIMIT_UNCERTAIN":rel?"RELATIONSHIP_DEVIATION":
        uncertain?"OPERATING_LIMIT_UNCERTAIN":"NO_DEVIATION_ESTABLISHED";
      const tags=new Set();
      if(rel){tags.add("disruption");tags.add("propagation");}
      if(exceeded||uncertain){tags.add("disruption");tags.add("availability");}
      if(tags.size)tags.add("response");
      return {valid:true,classification,reasons:[],nodes,edges,couplings:couplingResults,curvature:curv.map(String),
        curvatureBound:String(bound),observedMaxCurvature:String(maxCurv),curvatureBeyondBound:relationship,
        observedCommonMode:x.every(v=>v.eq(x[0])),
        affectedRelationships:edges.filter(e=>e.beyondUncertainty),tags:[...tags]};
    }catch(e){result.reasons.push(e.message);return result;}
  }
  // Conditional counts for an explicitly declared toy capability model:
  // each required observation contributes one envelope indicator, not a unit of real service.
  // Recompute from the native observation with the same kernel; do not trust a cached label.
  function assessRecoveryObservation(config,sample,expectedSequence){
    const r=analyzeObservation(config,sample,expectedSequence);
    const policy=config.recoveryPolicy;
    const withheld={valid:false,reason:"",capability:null,referenceProximity:null,
      trueCurvatureUpper:null,transportUpper:[],nodeEvidence:[],recoverySamplePass:false,
      observedClassification:r.classification,conditions:[]};
    if(!policy||policy.version!=="SYNTHETIC-RECOVERY-1.0"||policy.referenceProximity!=="1/4"||policy.consecutiveReadings!==3){
      withheld.reason="Unrecognized synthetic recovery policy";return withheld;
    }
    if(!r.valid){withheld.reason=r.reasons.join("; ");return withheld;}
    const proximity=Q.read(policy.referenceProximity);
    const nodeEvidence=r.nodes.map(n=>({...n,referenceIntervalWithin:Q.read(n.absoluteInterval[1]).le(proximity)}));
    const lower=nodeEvidence.filter(n=>n.operatingStatus==="WITHIN_DEMO_LIMIT").length;
    const exceeded=nodeEvidence.filter(n=>n.operatingStatus==="LIMIT_EXCEEDED").length;
    const uncertain=nodeEvidence.length-lower-exceeded,upper=lower+uncertain;
    const capability={lower,upper,total:nodeEvidence.length,definiteWithin:lower,definiteExceeded:exceeded,uncertain,
      allRequired:exceeded?"NOT_ALL_WITHIN":uncertain?"INDETERMINATE":"ALL_REQUIRED_WITHIN",
      model:"Conditional count of required observation envelopes; not a service percentage, uptime or real survivability estimate."};
    const trueCurvatureUpper=String(Q.read(r.observedMaxCurvature).add(Q.read(r.curvatureBound)));
    const transportUpper=r.couplings.map(c=>({id:c.id,name:c.name,upper:String(Q.read(c.observedMax).add(Q.read(c.errorBound)))}));
    const conditions=[
      {id:"data",passed:true,description:"Complete current synthetic measurement inventory and valid certificates"},
      {id:"envelope",passed:lower===nodeEvidence.length,description:"Every declared observation interval inside its illustrative operating envelope"},
      {id:"proximity",passed:nodeEvidence.every(n=>n.referenceIntervalWithin),description:"Every absolute normalized interval within the declared reference proximity 1/4"},
      {id:"curvature",passed:!r.curvatureBeyondBound,description:"No curvature component established beyond its conditional error bound"},
      {id:"relationships",passed:r.affectedRelationships.length===0,description:"No modeled link difference established beyond measurement uncertainty"},
      {id:"transport",passed:r.couplings.every(c=>c.identityHolds&&!c.beyondBound),description:"Approved transports satisfy exact sample identities with no transported curvature beyond their bounds"}
    ];
    return {valid:true,reason:"",capability,referenceProximity:policy.referenceProximity,trueCurvatureUpper,transportUpper,
      nodeEvidence,observedClassification:r.classification,conditions,recoverySamplePass:conditions.every(v=>v.passed)};
  }
  class Session {
    #config;#registry;#revision=0;#approvals=new Map();#global=false;#receipt=null;#events=[];
    constructor(mode="nominal",profile="water",registry=null){this.#registry=registry;this.load(mode,profile);}
    #revise(event){this.#revision++;this.#approvals.clear();this.#global=false;this.#receipt=null;this.#events.push({revision:this.#revision,event});}
    load(mode,profile=this.#config?.profileId||"water"){this.#config=createConfig(mode,profile);this.#revise("Loaded synthetic profile: "+profile+" / "+mode);return this.snapshot();}
    excludeSpare(exclude){
      requireOK(typeof exclude==="boolean","Scope decision must be explicit");
      const next=exclude?EXCLUSION_REASON:null;
      if(this.#config.optionalExclusion!==next){this.#config.optionalExclusion=next;this.#revise(exclude?"Explicitly scoped out optional spare":"Returned spare to unresolved inventory");}
      return this.snapshot();
    }
    approve(id,value){
      requireOK(typeof value==="boolean","Approval must be explicit");
      const e=evaluate(this.#config),row=e.couplings.find(r=>r.id===id);
      requireOK(row&&(!value||(e.mappingsReady&&row.passed)),"Cannot approve missing or failed certificate");
      if(value)this.#approvals.set(id,this.#revision);else this.#approvals.delete(id);
      this.#receipt=null;this.#events.push({revision:this.#revision,event:(value?"Approved ":"Withdrew ")+id});return this.snapshot();
    }
    confirmScope(value){
      requireOK(typeof value==="boolean","Scope review must be explicit");
      requireOK(!value||evaluate(this.#config).mathematicalReady,"Unresolved configuration cannot be authorized");
      this.#global=value;this.#receipt=null;this.#events.push({revision:this.#revision,event:value?"Confirmed synthetic scope and assumptions":"Withdrew scope confirmation"});return this.snapshot();
    }
    snapshot(){
      const e=evaluate(this.#config),approvals=this.#config.couplings.map(c=>({id:c.id,approved:this.#approvals.get(c.id)===this.#revision}));
      const blockers=[...e.blockers];
      if(approvals.some(a=>!a.approved))blockers.push("Every selected coupling requires an individual current-revision approval");
      if(!this.#global)blockers.push("Synthetic scope and assumptions not confirmed");
      const canCommission=e.mathematicalReady&&approvals.every(a=>a.approved)&&this.#global;
      return {revision:this.#revision,config:clone(this.#config),evaluation:e,approvals,scopeConfirmed:this.#global,
        canCommission,blockers,regulatory:this.#registry?this.#registry.referencesFor(this.#config.profileId):null,receipt:this.#receipt?clone(this.#receipt):null,events:clone(this.#events)};
    }
    commission(){
      const s=this.snapshot();requireOK(s.canCommission,"Commissioning blocked: "+s.blockers.join("; "));
      this.#events.push({revision:this.#revision,event:"Issued synthetic commissioning receipt"});
      this.#receipt={status:"COMMISSIONED_FOR_SYNTHETIC_SIMULATION",revision:s.revision,config:s.config,
        evaluation:s.evaluation,approvals:s.approvals,scopeConfirmed:true,regulatory:s.regulatory,events:clone(this.#events),
        customerData:false,liveMonitoringEnabled:false,operationalAuthorization:false,
        limitations:"Session-only demonstration; no signature, trusted clock, persistent approval ledger, real telemetry, physical isolation, live control or production authorization."};
      return this.snapshot();
    }
    report(){requireOK(this.#receipt&&this.snapshot().canCommission,"No current synthetic commissioning receipt");return clone(this.#receipt);}
  }
  return Object.freeze({PROFILES,SCENARIOS,EXCLUSION_REASON,certificate,curvature,evaluate,createConfig,syntheticObservation,analyzeObservation,assessRecoveryObservation,Session});
});
