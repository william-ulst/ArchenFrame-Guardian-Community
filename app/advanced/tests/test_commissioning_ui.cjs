// DOM behavior check; not actual browser rendering.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
class Element {
 constructor(tag="div",id=""){this.tagName=tag;this.id=id;this.children=[];this._text="";this.className="";this.disabled=false;this.checked=false;this.value="";this.handlers={};}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
 set textContent(v){this._text=String(v);this.children=[];}
 replaceChildren(...xs){this.children=xs;this._text="";}
 append(...xs){this.children.push(...xs);}
 addEventListener(name,f){(this.handlers[name]||=[]).push(f);}
 fire(name){for(const f of this.handlers[name]||[])f({target:this});}
 get classList(){return {toggle:(c,on)=>{const classes=new Set(this.className.split(/\s+/).filter(Boolean));on?classes.add(c):classes.delete(c);this.className=[...classes].join(" ");}};}
 click(){downloads.push(this.download);}
 remove(){}
}
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
let ids={},checks=0,blob=null;
const downloads=[];
for(const m of html.matchAll(/<([a-z]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){
 const e=ids[m[2]]=new Element(m[1],m[2]);e.disabled=/\bdisabled\b/.test(m[0]);
 const cls=m[0].match(/class="([^"]+)"/);if(cls)e.className=cls[1];
}
function find(root,id){if(root.id===id)return root;for(const c of root.children){const f=find(c,id);if(f)return f;}return null;}
function get(id){if(ids[id])return ids[id];for(const r of Object.values(ids)){const f=find(r,id);if(f)return f;}return null;}
const doc={getElementById:get,createElement:t=>new Element(t),body:new Element("body"),addEventListener:()=>{}};
const context=vm.createContext({document:doc,Blob,URL:{createObjectURL:b=>{blob=b;return "blob:test";},revokeObjectURL:()=>{}},setTimeout:()=>{},setInterval:()=>1,clearInterval:()=>{},fetch:()=>{throw Error("No network allowed in commissioning UI")},console});
function eq(a,b,msg){assert.deepEqual(a,b,msg);checks++;}
function click(id){const e=get(id);assert(e&&!e.disabled,id+" must be usable");e.fire("click");}
function mark(id,value){const e=get(id);assert(e&&!e.disabled,id+" must be usable");e.checked=value;e.fire("change");}
(async()=>{
 for(const name of ["regulatory-registry.js","regulatory-registry-data.js","commissioning-core.js","ccp-calibration.js","ccp-core.js","gcp10-calibration.js","gcp10-core.js","monitoring-core.js","recovery-core.js","recovery-ui.js","monitoring-ui.js"])vm.runInContext(fs.readFileSync(path.join(root,name),"utf8"),context);
 vm.runInContext(fs.readFileSync(path.join(root,"commissioning-ui.js"),"utf8"),context);
 eq(get("commission").className,"page","setup is initial page");
 eq(get("monitor").className,"page hidden","monitoring secondary page");eq(get("analysis"),null,"controlled fixture diagnostics excluded");
 eq(get("commResult").textContent,"Commissioning withheld","initially fail closed");
 eq(get("commRun").disabled,true,"initial commission button disabled");
 eq(get("commMeasurements").textContent.includes("Unassigned synthetic spare"),true,"unmapped measurement visible");
 eq(get("commApprove-identity").disabled,true,"no approval without complete mapping");
 eq(get("commExport").disabled,true,"no export before commissioning");
 click("commExclude");
 eq(get("commRevision").textContent.includes("Revision 2"),true,"explicit scope revision");
 eq(get("commMeasurements").textContent.includes("EXCLUDED"),true,"exclusion visible");
 eq(get("commBounds").textContent.includes("1/5"),true,"exact curvature bound visible");
 eq(get("commCertificates").textContent.includes("1/10"),true,"exact transported bound visible");
 eq(get("commApprove-identity").disabled,false,"valid individual approval enabled");
 mark("commApprove-identity",true);mark("commGlobal",true);
 eq(get("commRun").disabled,true,"second approval still required");
 mark("commApprove-attenuation",true);
 eq(get("commResult").textContent,"Ready for synthetic commissioning","ready only on all approvals");
 click("commRun");
 eq(get("commResult").textContent,"Commissioned for synthetic simulation","receipt issued");
 eq(get("commResultDetail").textContent.includes("Live monitoring remains disabled"),true,"scope boundary visible");
 eq(get("commExport").disabled,false,"export available");
 click("commExport");const report=JSON.parse(await blob.text());
 eq(report.status,"COMMISSIONED_FOR_SYNTHETIC_SIMULATION","exported status");
 eq(report.liveMonitoringEnabled,false,"exported monitor boundary");
 eq(report.operationalAuthorization,false,"export no authority");
 eq(downloads[0],"guardian-synthetic-commissioning-r2.json","receipt filename");
 mark("commApprove-identity",false);
 eq(get("commExport").disabled,true,"revoked receipt cannot export");
 eq(get("commRun").disabled,true,"revoked approval blocks");
 get("commissionScenario").value="units";click("commLoad");click("commExclude");
 eq(get("commMeasurements").textContent.includes("Native unit not certified"),true,"mapping error shown");
 eq(get("commRun").disabled,true,"bad units withheld");
 eq(get("commGlobal").disabled,true,"scope confirmation blocked");
 get("commissionScenario").value="identity";click("commLoad");click("commExclude");
 eq(get("commCertificates").textContent.includes("Mismatch"),true,"exact mismatch visible");
 eq(get("commApprove-attenuation").disabled,true,"failed certificate cannot approve");
 eq(get("commRun").disabled,true,"failed certificate fails closed");
 get("commissionScenario").value="nominal";click("commLoad");click("commExclude");
 eq(get("commApprove-identity").checked,false,"no old approvals restored");
 eq(get("commGlobal").checked,false,"no old scope confirmation restored");
 eq(get("commRun").disabled,true,"explicit fresh approvals necessary");
 eq(get("commRegistryScope").textContent.includes("US-REFERENCE-1.0.0"),true,"version visible");
 eq(get("commRegulatory").textContent.includes("SDWA section 1433"),true,"water reference visible");
 mark("commApprove-identity",true);mark("commApprove-attenuation",true);mark("commGlobal",true);click("commRun");
 for(const profile of ["power","banking","telecom","industry","integrated","water"]){
   get("commissionProfile").value=profile;get("commissionProfile").fire("change");
   eq(get("commissionScenario").value,"nominal","profile resets scenario");
   eq(get("commRun").disabled,true,"profile revision blocks commissioning");
   eq(get("commExport").disabled,true,"profile revision invalidates receipt");
   eq(get("commApprove-identity").checked,false,"prior approval cleared");
   eq(get("commGlobal").checked,false,"prior scope cleared");
   eq(get("commRegulatory").children.length,profile==="integrated"?7:3,"profile-specific references shown");
   click("commExclude");mark("commApprove-identity",true);mark("commApprove-attenuation",true);mark("commGlobal",true);click("commRun");click("commExport");
   const receipt=JSON.parse(await blob.text());
   eq(receipt.config.profileId,profile,"selected profile exported");
   eq(receipt.regulatory.applicability,"OWNER_REVIEW_REQUIRED","no legal applicability decision");
   eq(receipt.regulatory.reportability,"NOT_DETERMINED","no legal reporting decision");
   eq(receipt.regulatory.automaticFiling,false,"no auto filing");
   if(profile==="integrated"){
      eq(receipt.config.graph.edges.length,10,"integrated K5 edges");
      eq(receipt.evaluation.measurementCurvatureBound,"2/5","integrated exact bound");
      eq(get("commRegulatory").textContent.includes("NERC CIP-008-6"),true,"power reference included");
      eq(get("commRegulatory").textContent.includes("OSHA"),true,"industrial reference included");
   }
 }
 console.log(JSON.stringify({status:"GUARDIAN_ED05_COMMISSIONING_UI_LOGIC_PASSED",checks,actual_browser_rendering_tested:false,network_requests:0},null,2));
})().catch(e=>{console.error(e);process.exit(1);});
