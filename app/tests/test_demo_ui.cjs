const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),ids={},downloads=[],mailtos=[];let blob=null,checks=0;
class E{
 constructor(t="div",id=""){this.tagName=t;this.id=id;this.children=[];this._text="";this.handlers={};this.attributes={};this.dataset={};this.hidden=false;this.value="";this.className="";}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join("");}
 set textContent(t){this._text=String(t);this.children=[];}
 append(...xs){this.children.push(...xs)}
 replaceChildren(...xs){this.children=xs;this._text=""}
 setAttribute(k,v){this.attributes[k]=String(v)}
 getAttribute(k){return this.attributes[k]}
 get classList(){return {add:c=>{this.className+=" "+c;}};}
 addEventListener(k,f){(this.handlers[k]||=[]).push(f)}
 click(){if(this.download)downloads.push(this.download);else if(this.href?.startsWith("mailto:"))mailtos.push(this.href);else for(const f of this.handlers.click||[])f({target:this});}
 scrollIntoView(){}
 remove(){}
 checkValidity(){return true}
 reportValidity(){}
 setCustomValidity(){}
}
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");for(const m of html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const e=ids[m[2]]=new E(m[1],m[2]);e.hidden=/\bhidden\b/.test(m[0]);const tab=m[0].match(/data-tab="([^"]+)"/);if(tab)e.dataset.tab=tab[1];}
const document={getElementById:id=>ids[id],querySelectorAll:s=>{assert.equal(s,"[data-tab]");return Object.values(ids).filter(x=>x.dataset.tab)},createElement:t=>new E(t),body:new E("body")};
let hash="",hashHandler;const window={location:{get hash(){return hash},set hash(v){hash="#"+v;hashHandler?.()}},addEventListener:(k,f)=>{if(k==="hashchange")hashHandler=f},scrollTo(){}};
const ctx=vm.createContext({document,window,console,Blob,URL:{createObjectURL:b=>{blob=b;return "blob:test"},revokeObjectURL(){}},setTimeout:()=>0,fetch(){throw Error("Unexpected network request")}});
for(const f of ["regulatory-registry","regulatory-registry-data","commissioning-core","ccp-calibration","ccp-core","gcp10-calibration","gcp10-core","monitoring-core","threat-catalog","demo-core","demo-ui"])vm.runInContext(fs.readFileSync(path.join(root,f+".js"),"utf8"),ctx,{filename:f+".js"});
const eq=(a,b)=>{assert.deepEqual(a,b);checks++},has=(id,s)=>{assert.ok(ids[id].textContent.includes(s),id+" missing "+s);checks++};
(async()=>{
 eq(ids.domains.children.length,5);eq(ids.homeScreen.hidden,false);eq(ids.domainScreen.hidden,true);eq(ids.backHome.hidden,true);eq(ids.advancedLink.hidden,true);eq(ids.result.hidden,true);
 eq(ids.cases.children.length,0);eq(html.includes('role="tablist"'),false);eq(html.includes('More diagnostic tests'),false);
 for (let i=0;i<5;i++){
   ids.domains.children[i].click();eq(ids.homeScreen.hidden,true);eq(ids.domainScreen.hidden,false);eq(ids.backHome.hidden,false);eq(ids.cases.children.length,15);eq(ids.sectorCases.children.length,12);eq(ids.crossCases.children.length,12);eq(ids.universalCases.children.length,18);
   eq(ids.sectorCases.children[0].dataset.kind,["P01","B01","W01","T01","I01"][i]);has("brandContext",ids.domainTitle.textContent);eq(ids.result.hidden,true);
   ids.sectorCases.children[0].click();eq(ids.result.hidden,false);has("result-heading",["P01","B01","W01","T01","I01"][i]);has("coverageHeading","Symptom test");has("mailBody","not attack identification");ids.crossCases.children[0].click();eq(ids.result.hidden,false);has("result-heading","Integrated Five-Domain Environment");has("summary","Exact advisory + CCP priority");eq(ids.evidence.hidden,false);eq(ids.email.hidden,false);eq(ids.math.hidden,false);has("details","Power: delivered power");has("resultDescription",ids.domainTitle.textContent);
   ids.backHome.click();eq(ids.homeScreen.hidden,false);eq(ids.domainScreen.hidden,true);eq(ids.result.hidden,true);
 }
 ids.domains.children[2].click();has("domainTitle","Water & SCADA");
 ids.sectorCases.children.find(x=>x.dataset.kind==="W07").click();has("summary","Attack not assessed");has("coverageRequired","dosing");has("emailEmpty","No attack alert generated");eq(ids.emailControls.hidden,true);eq(ids.math.hidden,false);
 ids.sectorCases.children.find(x=>x.dataset.kind==="W09").click();has("summary","Evidence withheld");has("coverageHeading","Quality gate");has("mailBody","Mathematics withheld");
 ids.universalCases.children.find(x=>x.dataset.kind==="U01").click();has("summary","Attack not assessed");has("coverageRequired","Mail security");eq(ids.emailControls.hidden,true);
 ids.crossCases.children.find(x=>x.dataset.kind==="X11").click();has("summary","CCP priority raised");has("evidenceMetrics","0");has("coverageHeading","Symptom test");has("mailBody","Catalogue scenario: X11");
 ids.backScenarios.click();
 ids.cases.children.find(x=>x.dataset.kind==="drift").click();eq(ids.coverageReport.hidden,true);
 if(ids.result.hidden)console.error(ids.initial.textContent);
 eq(ids.result.hidden,false);has("result-heading","Subthreshold collective drift");has("summary","CCP priority raised");has("summary","None");eq(ids.timeline.children.length,20);has("evidenceMetrics","0");has("reason","Graph curvature is unchanged");
 eq(ids.evidence.hidden,false);eq(ids.email.hidden,false);eq(ids.math.hidden,false);has("mailBody","CCP diagnostic advisory");has("mailBody","SDWA");has("mailBody","NOT SENT");has("mathLive","max");
 ids.recipient.value="test@example.org";ids.compose.click();eq(mailtos.length,1);assert.ok(mailtos[0].startsWith("mailto:test%40example.org?subject="));checks++;
 ids.downloadMail.click();eq(downloads.at(-1),"guardian-water-DEMO-01.txt");assert.ok((await blob.text()).includes("CCP diagnostic advisory"));checks++;
 ids.exportRun.click();eq(downloads.at(-1),"guardian-water-drift.json");const run=JSON.parse(await blob.text());eq(run.report.emailDeliveryEnabled,false);eq(run.firstExact,null);
 ids.timeline.children[0].click();has("readingHeading","Sample 1");has("reason","No current escalation");eq(ids.email.hidden,false);eq(ids.math.hidden,false);
 ids.cases.children.find(x=>x.dataset.kind==="quality").click();has("summary","Evidence withheld");has("reason","Numerical assessment");has("evidenceMetrics","Withheld");
 ids.cases.children.find(x=>x.dataset.kind==="units").click();has("summary","Evidence withheld");
 ids.cases.children.find(x=>x.dataset.kind==="normal").click();has("summary","No priority or advisory");eq(ids.emailEmpty.hidden,false);eq(ids.emailControls.hidden,true);eq(ids.math.hidden,false);
 ids.backHome.click();eq(ids.recipient.value,"");eq(ids.homeScreen.hidden,false);eq(ids.domainScreen.hidden,true);
 window.location.hash="telecom";has("domainTitle","Telecommunications");eq(ids.domainScreen.hidden,false);window.location.hash="integrated";eq(ids.homeScreen.hidden,false);eq(ids.domainScreen.hidden,true);
 console.log(JSON.stringify({status:"CE04_CATALOGUE_UI_PASSED",checks,actual_browser_rendering:false,mail_client_opening_tested:false}));
})().catch(e=>{console.error(e);process.exitCode=1});
