// Controlled DOM and timer harness: not actual rendering, network or email delivery.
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
 eq(get("monitorStart").disabled,true,"cannot start before receipt");
 eq(get("monitorStep").disabled,true,"cannot step before receipt");
 eq(get("commMonitor").disabled,true,"cannot transition before receipt");
 includes("commMonitorPolicy","SYNTHETIC-LIMIT-1.0","policy disclosed at setup");
 commission();
 eq(get("monitorStart").disabled,false,"receipt enables monitoring");
 eq(get("commMonitor").disabled,false,"transition enabled");
 click("monitorStep");
 includes("monitorObservationStatus","No deviation established","nominal observation");
 includes("monitorTemporalStatus","Warming up","temporal warmup visible");
 includes("monitorConsolidatedStatus","WARMUP","consolidated warmup visible");
 eq(get("monitorCount").textContent,"1 / 120","one sample");
 eq(get("monitorAlertCount").textContent,"0","no nominal alert");
 eq(timers.size,0,"single step does not schedule timer");
 eq(get("monitorEmailExport").disabled,true,"no nominal email");
 select("monitorScenario","relation");click("monitorStep");
 includes("monitorObservationStatus","Modeled relationship deviation","relation classification");
 includes("monitorMetrics","1/5","bound displayed");
 includes("monitorRelationships","Difference beyond uncertainty","affected link evidence");
 includes("monitorCouplings","Exact match","certified transport displayed");
 eq(get("monitorAlertCount").textContent,"1","first alert");
 includes("monitorEmailPreview","US-REFERENCE-1.0.0","versioned email");
 includes("monitorEmailPreview","SDWA section 1433","domain reference");
 includes("monitorEmailPreview","NOT_DETERMINED","no reportability");
 includes("monitorEmailStatus","not delivered","email preview boundary");
 click("monitorEmailExport");eq(downloads.at(-1),"guardian-sim-001-email-preview.txt","email download");
 eq((await blob.text()).includes("SIMULATED ALERT — NOT SENT"),true,"exported email labeled");
 select("monitorScenario","common");click("monitorStart");
 eq(timers.size,1,"automatic timer started");
 includes("monitorObservationStatus","operating limit exceeded","flat operating excursion");
 includes("monitorTemporalStatus","Exact operating-limit evidence","hard limit visible");
 includes("monitorConsolidatedStatus","HARD LIMIT PRIORITY","consolidated hard limit visible");
 includes("monitorTemporalPreview","Preview only; not delivered","temporal preview only");
 includes("monitorMetrics","Observed state all equalYes","common mode evidence");
 includes("monitorEmailPreview","Observed max |Lx|: 0","email shows flat curvature");
 eq(get("monitorStep").disabled,true,"no duplicate single-step while running");
 tick();eq(get("monitorAlertCount").textContent,"2","identical alert suppressed");
 select("monitorScenario","missing");tick();
 includes("monitorObservationStatus","assessment withheld","missing data withheld");
 includes("monitorTemporalStatus","invalid evidence","temporal quality gate visible");
 includes("monitorConsolidatedStatus","QUALITY WITHHELD","consolidated quality visible");
 includes("monitorQuality","Missing mandatory sample","quality reason");
 eq(get("monitorMeasurements").children.length,0,"stale numeric table cleared");
 eq(get("monitorRelationships").children.length,0,"stale linked result cleared");
 eq(get("monitorAlertCount").textContent,"3","quality advisory recorded");
 includes("monitorEmailPreview","Mathematics withheld","withheld email");
 select("monitorAlertSelect","SIM-001");includes("monitorEmailPreview","Modeled relationship deviation","historical alert selectable");
 click("monitorExport");const report=JSON.parse(await blob.text());
 eq(report.readings.length,5,"all readings exported");eq(report.alerts.length,3,"deduplicated alerts exported");
 eq(report.liveMonitoringEnabled,false,"report no live monitoring");
 eq(report.readings[0].consolidated.state,"WARMUP","consolidated exported");
 eq(report.consolidatedEvents.every(e=>e.delivery==="PREVIEW_ONLY_NOT_SENT"),true,"consolidated export preview");
 eq(report.readings[0].temporal.state,"WARMUP","export temporal result");
 eq(report.temporalEvents.every(e=>e.delivery==="PREVIEW_ONLY_NOT_SENT"),true,"temporal export delivery boundary");
 eq(report.emailDeliveryEnabled,false,"report no email delivery");
 eq(report.operationalAuthorization,false,"report no authorization");
 doc.hidden=true;docEvents.visibilitychange();eq(timers.size,0,"hidden tab pauses interval");
 includes("monitorStatus","PAUSED","pause status");
 doc.hidden=false;docEvents.visibilitychange();eq(timers.size,0,"no silent resume");
 click("monitorStart");eq(timers.size,1,"explicit resume");
 mark("commApprove-identity",false);
 eq(timers.size,0,"revoke stops active interval");
 includes("monitorStatus","INVALIDATED","revocation historical state");
 includes("monitorObservationStatus","Historical","historic reading label");
 eq(get("monitorStart").disabled,true,"revoked start blocked");
 eq(get("monitorStep").disabled,true,"revoked step blocked");
 eq(get("monitorExport").disabled,false,"historical evidence can export");
 click("monitorExport");eq(JSON.parse(await blob.text()).state,"INVALIDATED","historical export state");
 mark("commApprove-identity",true);click("commRun");eq(get("monitorNew").disabled,false,"fresh receipt enables explicit new run");
 eq(get("monitorStart").disabled,true,"invalidated run cannot resume");
 click("monitorNew");eq(get("monitorCount").textContent,"0 / 120","new run resets historical panel");
 eq(get("monitorScenario").value,"nominal","new run baseline input");
 select("commissionProfile","integrated");commission();click("monitorNew");
 select("monitorScenario","spread");click("monitorStep");click("monitorStep");click("monitorStep");click("monitorStep");
 includes("monitorStatus","Integrated Five-Domain Environment","integrated profile");
 includes("monitorMetrics","2/5","integrated bound");
 includes("monitorRelationships","Power: delivered power","cross-domain edges");
 includes("monitorRelationships","Industry: completed production","industry edges");
 includes("monitorEmailPreview","US-SEC-8K-1-05","cross-domain reference");
 click("monitorExport");const integrated=JSON.parse(await blob.text());
 eq(integrated.readings.length,4,"four evolving readings");
 eq(integrated.readings.at(-1).result.edges.length,10,"ten graph relationships");
 eq(integrated.readings.at(-1).result.nodes.length,5,"five domain measurements");
 eq(integrated.commissioning.config.profileId,"integrated","commissioning bound to run");
 eq(integrated.alerts.every(a=>a.delivery==="PREVIEW_ONLY_NOT_SENT"),true,"every alert preview only");
 console.log(JSON.stringify({status:"GUARDIAN_ED06_MONITORING_UI_LOGIC_PASSED",checks,actual_browser_rendering_tested:false,network_requests:0,email_delivery:false},null,2));
})().catch(e=>{console.error(e);process.exit(1);});
