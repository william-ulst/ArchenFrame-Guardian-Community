"use strict";
(function(){
const D=GuardianDemo,M=GuardianMonitoring,registry=GuardianRegulatory.createRegistry(GuardianRegulatoryData);
const $=id=>document.getElementById(id),el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=String(txt);if(cls)e.className=cls;return e;};
let profile=undefined,current=null,activeAlert=0,activeReading=0;
function text(id,str){$(id).textContent=str;}
function clear(id){$(id).replaceChildren();}
function button(label,cls,fn){const b=el("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;}
function metric(container,label,val,cls){const e=el("div",undefined,"metric");e.append(el("small",label),el("strong",val,cls));container.append(e);}
function table(root,headers,rows){const wrap=el("div",undefined,"tablewrap"),t=el("table"),head=el("thead"),hr=el("tr"),body=el("tbody");for(const h of headers)hr.append(el("th",h));head.append(hr);for(const row of rows){const tr=el("tr");for(const v of row)tr.append(el("td",v));body.append(tr);}t.append(head,body);wrap.append(t);root.append(wrap);}
function labelClass(e){const x=e.consolidated;if(!e.result.valid)return"withheld";if(x.hardLimitPriority)return"exact";if(x.priority)return"priority";if(x.recoveryReview)return"review";return"calm";}
function titleFor(k){return k==="local"?D.DOMAINS[profile].local:k==="spread"?D.DOMAINS[profile].spread:D.CASES[k].title;}
const sectorInfo={
 power:{name:"Power Grid & Utilities",mark:"PG",purpose:"Examine modeled voltage, delivered power and grid-frequency disturbances.",description:"Electricity generation and distribution, grid signals and utility operations."},
 banking:{name:"Banking & Finance",mark:"BF",purpose:"Examine modeled transaction rates, settlement volumes and processing delays.",description:"Payments, transaction processing and financial service continuity."},
 water:{name:"Water & SCADA",mark:"WS",purpose:"Examine modeled reservoir levels, pump pressure and water-distribution flow.",description:"Water treatment, pumping, distribution and supervisory control."},
 telecom:{name:"Telecommunications",mark:"TC",purpose:"Examine modeled traffic, delivery rates and communications latency.",description:"Network traffic, connectivity and communications availability."},
 industry:{name:"Industrial & Supply Chain",mark:"IS",purpose:"Examine modeled material input, production and dispatch continuity.",description:"Manufacturing, production flows and supply-chain operations."}
};
function viewName(key){return sectorInfo[key]?.name||D.DOMAINS[key].name;}
function routeKey(){const key=window.location.hash.slice(1);return Object.hasOwn(sectorInfo,key)?key:null;}
function navigate(key){window.location.hash=key||"home";applyRoute();}
function applyRoute(){
 const next=routeKey();if(next===profile&&((next!==null&&!$("domainScreen").hidden)||(next===null&&!$("homeScreen").hidden)))return;
 profile=next;current=null;activeAlert=0;activeReading=0;
 $("homeScreen").hidden=!!profile;$("domainScreen").hidden=!profile;$("backHome").hidden=!profile;$("advancedLink").hidden=!profile;
 $("result").hidden=true;$("initial").hidden=false;text("initial","Run any demonstration above. The results, evidence, email and mathematics will appear below.");
 $("recipient").value="";
 if(profile){const i=sectorInfo[profile];text("brandContext",i.name+" · Evaluation workbench");text("domainTitle",i.name);text("domainContext",D.DOMAINS[profile].context);text("domainPurpose",i.purpose);text("domainMark",i.mark);$("sectorHero").dataset.sector=profile;document.title="ArchenFrame Guardian — "+i.name;renderCases();}
 else{text("brandContext","Critical Infrastructure Diagnostics & Resilience");document.title="ArchenFrame Guardian — Choose your industry";}
 window.scrollTo({top:0,behavior:"auto"});
}
function renderDomains(){clear("domains");for(const [key,d] of Object.entries(sectorInfo)){const b=button(undefined,"domain home-card",()=>navigate(key));b.dataset.sector=key;b.append(el("span",d.mark,"home-mark"),el("strong",d.name),el("span",d.description,"home-description"),el("b","Enter industry workbench →"));$("domains").append(b);}}
const coverageLabels={EFFECT_PROXY:"Symptom test",QUALITY_GATE:"Quality gate",TELEMETRY_GAP:"Telemetry gap"};
const coverageClass={EFFECT_PROXY:"effect",QUALITY_GATE:"quality",TELEMETRY_GAP:"gap"};
function catalogueButton(c,runProfile,container){
 const b=button(undefined,"case catalogue-card",()=>runCase(c.id,runProfile));b.dataset.kind=c.id;
 const on=current?.profile===runProfile&&current?.kind===c.id;b.setAttribute("aria-pressed",String(on));if(on)b.classList.add("active");
 b.append(el("span",c.id+" · "+coverageLabels[c.coverage],"coverage-tag "+coverageClass[c.coverage]),el("strong",c.title),el("span",c.description),el("b",c.coverage==="TELEMETRY_GAP"?"View coverage test →":"Run scenario →"));$(container).append(b);
}
function renderCases(){
 for(const id of ["sectorCases","crossCases","universalCases","cases"])clear(id);
 for(const c of D.CATALOG.casesFor(profile))catalogueButton(c,profile,"sectorCases");
 for(const c of D.CATALOG.casesFor("integrated"))catalogueButton(c,"integrated","crossCases");
 for(const c of D.CATALOG.universal)catalogueButton(c,profile,"universalCases");
 const order=[...Object.keys(D.CASES).filter(k=>k!=="normal"),"normal"];
 for(const key of order){const c=D.CASES[key],b=button(undefined,"case",()=>runCase(key,profile));b.dataset.kind=key;const on=current?.profile===profile&&current?.kind===key;b.setAttribute("aria-pressed",String(on));if(on)b.classList.add("active");b.append(el("strong",titleFor(key)),el("span",c.description),el("b","View results →"));$("cases").append(b);}
}
$("backScenarios").addEventListener("click",()=>{const buttons=["sectorCases","crossCases","universalCases","cases"].flatMap(id=>Array.from($(id).children));const active=buttons.find(b=>b.getAttribute("aria-pressed")==="true");(active||$("scenarioStart")).scrollIntoView({block:"center",behavior:"smooth"});});
$("backHome").addEventListener("click",()=>navigate(null));window.addEventListener("hashchange",applyRoute);
function runCase(kind,runProfile=profile){
 try{
  current=D.run(runProfile,kind,registry);activeAlert=0;activeReading=current.focus;
  $("initial").hidden=true;$("result").hidden=false;renderCases();
  text("result-heading",current.caseTitle+" · "+viewName(runProfile));
  text("resultDescription",(runProfile==="integrated"?"Combined five-domain model, opened from "+viewName(profile)+". ":"")+(current.catalog?.description||D.CASES[kind].description));
  const r=current.report,has=current.alerts.length>0,priority=current.firstPriority!==null,exact=current.firstExact!==null,invalid=r.readings.some(e=>!e.result.valid);
  clear("summary");const sum=$("summary");
  const outcome=current.catalog?.coverage==="TELEMETRY_GAP"?"Attack not assessed":invalid?"Evidence withheld":priority&&exact?"Exact advisory + CCP priority":priority?"CCP priority raised":exact?"Exact advisory generated":"No priority or advisory";
  metric(sum,"Run outcome",outcome,"outcome "+(invalid?"tone-review":priority&&exact?"tone-alert":priority?"tone-priority":"tone-calm"));
  metric(sum,"First exact advisory",exact?"#"+current.firstExact:"None");
  metric(sum,"First CCP priority",priority?"#"+current.firstPriority:"None");
  metric(sum,"Generated alert previews",current.alerts.length);
  $("coverageReport").hidden=!current.catalog;
  if(current.catalog){
   const c=current.catalog;
   text("coverageHeading",coverageLabels[c.coverage]+" — "+(c.coverage==="TELEMETRY_GAP"?"required evidence not available":c.coverage==="QUALITY_GATE"?"diagnostic assessment withheld on invalid evidence":"observable symptom, not attack attribution"));
   text("coverageDescription",c.coverage==="TELEMETRY_GAP"?"The engine evaluated unchanged synthetic operating readings as a negative control. It cannot determine whether this attack occurred because the required evidence is not present. No attack alert is manufactured.":c.coverage==="QUALITY_GATE"?"The invalid observation was deliberately introduced as data-quality evidence. Withholding is not proof of an attack.":"The exact and CCP engines evaluated a purpose-built synthetic observation sequence in the current model. A priority indicates the observed disturbance, not that this named attack occurred.");
   text("coverageRequired","Additional evidence needed for attack-specific investigation: "+c.required);
  }
  text("timelineLabel",r.readings.length+" readings · first "+current.baseline+" reference");
  clear("timeline");for(const e of r.readings){const cls=labelClass(e),b=button(e.sequence,"reading "+cls,()=>{activeReading=e.sequence;renderEvidence();updateTimeline();});b.dataset.sequence=String(e.sequence);if(e.sequence===current.baseline+1)b.dataset.boundary="true";b.setAttribute("aria-label","Sample "+e.sequence+", "+D.stateName(e.consolidated.state));b.title="Sample "+e.sequence+" • "+(e.scenarioLabel||M.SCENARIOS[e.scenario])+" • "+D.stateName(e.consolidated.state);$("timeline").append(b);}
  updateTimeline();renderEvidence();renderMail();
  // Results immediately below the case grid; do not jump past the evidence.
  $("result").scrollIntoView({block:"start",behavior:"smooth"});
 }catch(err){current=null;$("result").hidden=true;$("initial").hidden=false;text("initial","Demonstration failed: "+err.message);}
}
function updateTimeline(){for(const b of $("timeline").children)b.setAttribute("aria-pressed",String(Number(b.dataset.sequence)===activeReading));}
function renderEvidence(){
 const e=current.report.readings.find(x=>x.sequence===activeReading),r=e.result,x=e.consolidated;
 text("readingHeading","Sample "+e.sequence+" — "+(e.scenarioLabel||M.SCENARIOS[e.scenario]));text("readingBadge",D.stateName(x.state));$("readingBadge").className="badge tone-"+(labelClass(e)==="exact"?"alert":labelClass(e));
 const expl=current.catalog?.coverage==="TELEMETRY_GAP"?"No attack-specific inference can be made with the available observations. The nominal test is not evidence that the system is secure.":!r.valid?"Required evidence is unavailable. Numerical assessment and temporal history are withheld; this is a data-quality advisory, not a detected intrusion.":x.hardLimitPriority?"The independent illustrative operating envelope was exceeded; exact hard-limit priority cannot be suppressed by statistical review.":x.priority&&r.observedCommonMode?"Graph curvature is unchanged because the normalized readings move together. CCP’s temporal evidence raises priority separately.":x.priority?"CCP statistical evidence raises a diagnostic priority. See the underlying relationship and operating-envelope values below.":x.recoveryReview?"Past evidence remains available while the current reading is under recovery review. This is not clearance.":r.classification!=="NO_DEVIATION_ESTABLISHED"?"The exact diagnostic produced an advisory at this sample.":"No current escalation is established; this is not a statement of safety.";
 text("reason",expl+" "+x.reason);
 clear("evidenceMetrics");const p=$("evidenceMetrics");metric(p,"Exact classification",r.valid?M.LABELS[r.classification]:"Withheld");metric(p,"Observed max |Lx|",r.valid?r.observedMaxCurvature:"Withheld");metric(p,"Uncertainty bound",r.valid?r.curvatureBound:"Withheld");metric(p,"FWatch / FV priority",(x.priority?"Yes":"No")+" / "+(x.vectorOnlyPriority===null?"N/A":x.vectorOnlyPriority?"Yes":"No"));
 clear("details");const dd=$("details");
 if(r.valid){
  dd.append(el("h4","Measurement evidence"));table(dd,["Measurement","Native value","Normalized x ± u","Curvature","Envelope"],r.nodes.map(n=>[n.name,n.nativeValue+" "+n.unit,n.normalized+" ± "+n.uncertainty,n.curvature,n.operatingStatus.replaceAll("_"," ")]));
  dd.append(el("h4","Modeled relationships"));table(dd,["Relationship","Weighted difference","Uncertainty","Beyond bound"],r.edges.map(z=>[z.fromName+" ↔ "+z.toName,z.weightedDifference,z.weightedUncertainty,z.beyondUncertainty?"Yes":"No"]));
  dd.append(el("h4","Certified transports"));table(dd,["Transport","Gain","Transformed max","Conditional bound"],r.couplings.map(z=>[z.name,z.gain,z.observedMax,z.errorBound]));
 }else dd.append(el("p",r.reasons.join("; ")));
 clear("flags");const fl=$("flags");table(fl,["GCP10 field","Value"],[["State",D.stateName(x.state)],["Priority",String(x.priority)],["Exact hard priority",String(x.hardLimitPriority)],["FV comparison",String(x.vectorOnlyPriority)],["Raw advisory retained",String(x.rawAdvisory)],["Recovery review",String(x.recoveryReview)],["Independent watch re-entry",String(x.renewedWatchPriority)],["Statistical evidence available",String(x.statisticalEvidenceAvailable)],["Epoch reading",x.epochReading+" / "+x.epochCap],["Explanation",x.reason]]);
 text("mathLive",r.valid?"For selected sample #"+e.sequence+": observed maximum |Lx| = "+r.observedMaxCurvature+"; certified bound = "+r.curvatureBound+".":"For sample #"+e.sequence+": numerical evidence withheld.");
}
function renderMail(){
 const list=current.alerts;text("alertCount",list.length);$("emailEmpty").hidden=list.length!==0;$("emailControls").hidden=list.length===0;clear("alerts");
 for(let i=0;i<list.length;i++){const a=list[i],b=button("#"+a.sequence+" · "+a.title,"",()=>{activeAlert=i;renderMail();});b.setAttribute("aria-pressed",String(i===activeAlert));$("alerts").append(b);}
 if(!list.length){text("emailEmpty",current.catalog?.coverage==="TELEMETRY_GAP"?"No attack alert generated: required attack-specific evidence is absent. An engineer would need the additional telemetry identified above.":"No advisory was generated in this run.");return;}const a=list[activeAlert];
 text("mailSubject",a.subject);text("mailSignals",a.signals.join(" + ")+" · preview only · reference registry "+a.references.version);text("mailBody",a.body);
}
function download(name,content,type){const b=new Blob([content],{type}),url=URL.createObjectURL(b),a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$("exportRun").addEventListener("click",()=>{if(current)download("guardian-"+current.profile+"-"+current.kind+".json",JSON.stringify(current,null,2),"application/json");});
$("downloadMail").addEventListener("click",()=>{const a=current?.alerts[activeAlert];if(a)download("guardian-"+current.profile+"-"+a.id+".txt","Subject: "+a.subject+"\n\n"+a.body,"text/plain;charset=utf-8");});
$("compose").addEventListener("click",()=>{const a=current?.alerts[activeAlert];if(!a)return;const input=$("recipient");if(input.value&&!input.checkValidity()){input.reportValidity();return;}const to=input.value.trim();if(to&&!/^[^\s@?&#,;]+@[^\s@?&#,;]+\.[^\s@?&#,;]+$/.test(to)){input.setCustomValidity("Enter one valid email address.");input.reportValidity();input.setCustomValidity("");return;}const uri="mailto:"+encodeURIComponent(to)+"?subject="+encodeURIComponent(a.subject)+"&body="+encodeURIComponent(a.shortBody);const link=el("a");link.href=uri;document.body.append(link);link.click();link.remove();});
renderDomains();applyRoute();
})();
