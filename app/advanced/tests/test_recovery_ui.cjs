// ED07 controlled DOM and timer harness: not actual browser rendering or operations.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
class Element{
 constructor(tag="div",id=""){this.tagName=tag;this.id=id;this.children=[];this._text="";this.className="";this.disabled=false;this.checked=false;this.value="";this.handlers={};}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
 set textContent(v){this._text=String(v);this.children=[];}
 append(...xs){this.children.push(...xs);}
 replaceChildren(...xs){this.children=xs;this._text="";}
 addEventListener(name,f){(this.handlers[name]||=[]).push(f);}
 fire(name){for(const f of this.handlers[name]||[])f({target:this});}
 get classList(){return {toggle:(c,on)=>{const a=new Set(this.className.split(/\s+/).filter(Boolean));on?a.add(c):a.delete(c);this.className=[...a].join(" ");}};}
 click(){if(this.download)downloads.push(this.download);else this.fire("click");}
 remove(){}
}
const html=fs.readFileSync(path.join(root,"index.html"),"utf8"),ids={},downloads=[],timers=new Map(),docEvents={};
let nextTimer=0,blob=null,checks=0;
for(const m of html.matchAll(/<([a-z]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){
 const e=ids[m[2]]=new Element(m[1],m[2]);e.disabled=/\bdisabled\b/.test(m[0]);const c=m[0].match(/class="([^"]+)"/);if(c)e.className=c[1];
}
function find(e,id){if(e.id===id)return e;for(const c of e.children){const f=find(c,id);if(f)return f;}return null;}
function get(id){if(ids[id])return ids[id];for(const e of Object.values(ids)){const f=find(e,id);if(f)return f;}return null;}
const doc={getElementById:get,createElement:t=>new Element(t),body:new Element("body"),hidden:false,addEventListener:(n,f)=>docEvents[n]=f};
const ctx=vm.createContext({document:doc,Blob,URL:{createObjectURL:b=>{blob=b;return "blob:test";},revokeObjectURL:()=>{}},setTimeout:()=>0,
 setInterval:(f,ms)=>{assert.equal(ms,2000);timers.set(++nextTimer,f);return nextTimer;},clearInterval:id=>timers.delete(id),
 fetch:()=>{throw Error("Monitoring must not fetch network data");},console});
const eq=(a,b,label)=>{assert.deepEqual(a,b,label);checks++};
const includes=(id,v,label)=>eq(get(id).textContent.includes(v),true,label);
function click(id){const e=get(id);assert(e&&!e.disabled,id+" enabled");e.fire("click");}
function mark(id,value){const e=get(id);assert(e&&!e.disabled,id+" enabled");e.checked=value;e.fire("change");}
function select(id,v){const e=get(id);assert(e&&!e.disabled,id+" enabled");e.value=v;e.fire("change");}
function tick(){assert.equal(timers.size,1);[...timers.values()][0]();}
function commission(){click("commExclude");mark("commApprove-identity",true);mark("commApprove-attenuation",true);mark("commGlobal",true);click("commRun");}
(async()=>{
 for(const f of ["regulatory-registry.js","regulatory-registry-data.js","commissioning-core.js","ccp-calibration.js","ccp-core.js","gcp10-calibration.js","gcp10-core.js","monitoring-core.js","recovery-core.js","recovery-ui.js","monitoring-ui.js","commissioning-ui.js"])vm.runInContext(fs.readFileSync(path.join(root,f),"utf8"),ctx);
 eq(get("recoveryOpen").disabled,true,"no alert before commissioning");
 eq(get("recoverySample").disabled,true,"no recovery sample without assessment");
 eq(get("recoveryIssue").disabled,true,"no issue before gate");
 includes("commRecoveryPolicy","SYNTHETIC-RECOVERY-1.0","declared recovery policy");
 commission();
 click("monitorStep");
 eq(get("recoveryOpen").disabled,true,"nominal no advisory");
 select("monitorScenario","excursion");click("monitorStart");
 eq(get("recoveryOpen").disabled,true,"must pause active monitor");click("monitorPause");
 eq(get("recoveryOpen").disabled,false,"alert available");
 click("recoveryOpen");includes("recoveryState","Awaiting fresh evidence","assessment opened");
 includes("recoveryMetrics","2–2 / 3","original incident modeled count");
 includes("recoveryScope","fresh evidence after sample 2","anchor shown");
 eq(get("recoveryIssue").disabled,true,"no instant re-evaluation");
 includes("recoveryRegScope","US-REFERENCE-1.0.0","reference version");
 includes("recoveryRegulatory","SDWA section 1433","water reference");
 includes("recoveryRegScope","NOT_DETERMINED","no reportability");
 select("recoveryScenario","relation");click("recoverySample");
 includes("recoveryState","Recovery conditions not met","partial not restoration");
 includes("recoveryCapability","Within: 3","all envelopes but relationship failure");
 includes("recoveryConditions","Not satisfied","condition failure visible");
 select("recoveryScenario","near_reference");click("recoverySample");
 includes("recoveryMetrics","1 / 3","first pass");includes("monitorObservationStatus","No deviation established","same monitor evaluated");
 click("recoverySample");includes("recoveryMetrics","2 / 3","second pass");eq(get("recoveryReview").disabled,true,"not ready to review");
 select("recoveryScenario","missing");click("recoverySample");
 includes("recoveryState","Data quality insufficient","quality failure");
 includes("recoveryMetrics","Withheld","no stale metric");
 eq(get("recoveryNodes").children.length,0,"no stale nodes");
 includes("recoveryMetrics","0 / 3","streak reset");
 select("recoveryScenario","nominal");click("recoverySample");
 select("recoveryScenario","near_reference");click("recoverySample");
 click("recoverySample");
 includes("recoveryState","Ready for synthetic re-evaluation","fresh gate");
 eq(get("recoveryIssue").disabled,true,"review required");
 mark("recoveryReview",true);eq(get("recoveryIssue").disabled,false,"explicit review");
 // A newer observation while review is checked invalidates the review binding.
 click("recoverySample");eq(get("recoveryReview").checked,false,"old review cleared on newer evidence");
 eq(get("recoveryIssue").disabled,true,"cannot issue on old review");
 mark("recoveryReview",true);click("recoveryIssue");
 includes("recoveryState","Synthetic re-evaluation conditions recorded","receipt recorded");
 includes("recoveryReceipt","no operational restoration authorization","no safety claim");
 click("recoveryExport");let report=JSON.parse(await blob.text());
 eq(report.currentReceipt.status,"SYNTHETIC_REEVALUATION_CONDITIONS_MET","receipt exported");
 eq(report.currentReceipt.evidence.length,3,"fresh evidence attached");
 eq(report.operationalRestorationAuthorized,false,"no restoration authorization");
 eq(report.actualServiceCapabilityDetermined,false,"no actual capacity claim");
 eq(report.automaticFiling,false,"no filing");
 eq(downloads.at(-1),"guardian-synthetic-recovery-r2-sim-001.json","export filename");
 select("recoveryScenario","common");click("recoverySample");
 includes("recoveryState","Recovery conditions not met","relapse");
 includes("recoveryCapability","Within: 0","common-mode relay caught");
 includes("recoveryReceipt","historical","receipt historical on relapse");
 eq(get("recoveryIssue").disabled,true,"relapse blocks");
 mark("commApprove-identity",false);
 includes("recoveryState","Historical assessment","withdrawal invalidates recovery");
 eq(get("recoverySample").disabled,true,"invalidated sample blocked");
 eq(get("recoveryExport").disabled,false,"historical evidence exportable");
 click("recoveryExport");report=JSON.parse(await blob.text());eq(report.currentReceipt,null,"no outdated current receipt");
 eq(report.receipts.length,1,"historical receipt retained");
 mark("commApprove-identity",true);click("commRun");click("monitorNew");
 includes("recoveryState","Historical assessment","replacement historical");
 eq(get("recoverySample").disabled,true,"can't use new monitor with old assessment");
 select("commissionProfile","integrated");commission();click("monitorNew");
 select("monitorScenario","common");click("monitorStep");click("recoveryOpen");
 includes("recoveryScope","Integrated Five-Domain Environment","integrated capability scope");
 includes("recoveryMetrics","0–0 / 5","five model slots failed");
 includes("recoveryRegulatory","US-SEC-8K-1-05","cross-domain reference");
 select("recoveryScenario","boundary");click("recoverySample");includes("recoveryMetrics","0–5 / 5","uncertain capability range");
 select("recoveryScenario","nominal");click("recoverySample");click("recoverySample");click("recoverySample");
 includes("recoveryMetrics","5–5 / 5","five modeled observation envelopes within limit");
 includes("recoveryMetrics","2/5","nonzero conditional true curvature bound");
 mark("recoveryReview",true);click("recoveryIssue");click("recoveryExport");
 const integrated=JSON.parse(await blob.text());eq(integrated.currentReceipt.profile,"integrated","integrated receipt profile");
 eq(integrated.currentReceipt.latestCapability.total,5,"five model slots");
 eq(integrated.regulatory.version,"US-REFERENCE-1.0.0","version pinned");
 eq(integrated.currentReceipt.operationalRestorationAuthorized,false,"no operational clearance");
 eq(timers.size,0,"single-step recovery never starts timer");
 console.log(JSON.stringify({status:"GUARDIAN_ED07_RECOVERY_UI_LOGIC_PASSED",checks,actual_browser_rendering_tested:false,network_requests:0,operational_restoration_authorized:false},null,2));
})().catch(e=>{console.error(e);process.exit(1);});
