/* ED04 synthetic commissioning presentation — all mathematical decisions come from shared core. */
(function(){
  "use strict";
  const $=id=>document.getElementById(id),api=globalThis.GuardianCommissioning;
  const registry=globalThis.GuardianRegulatory.createRegistry(globalThis.GuardianRegulatoryData);
  const session=new api.Session("nominal","water",registry);
  const monitor=globalThis.GuardianMonitoringUI.attach(session,registry);
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
  const append=(e,...children)=>{e.append(...children);return e;};
  const cell=(text,cls="")=>make("td",cls,text);
  const set=(id,text)=>{$(id).textContent=text;};
  function table(head,rows){
    const t=make("table"),th=make("thead"),tr=make("tr");
    for(const label of head)tr.append(make("th","",label));
    th.append(tr);t.append(th);
    const body=make("tbody");for(const row of rows)body.append(append(make("tr"),...row));t.append(body);
    return append(make("div","table-wrap"),t);
  }
  const matrixText=m=>m?m.map(row=>"[ "+row.join("   ")+" ]").join("\n"):"Not issued";
  function detail(label,matrix){
    const x=make("div","comm-matrix");x.append(make("strong","",label),make("pre","",matrixText(matrix)));return x;
  }
  function metric(label,value){return append(make("div","metric"),make("small","",label),make("strong","",value??"Withheld"));}
  function doAction(fn){try{fn();set("commissionMessage","");render();}catch(e){set("commissionMessage",e.message);}}
  function render(){
    const s=session.snapshot(),c=s.config,e=s.evaluation;
    set("commRevision","Revision "+s.revision+" · session only");
    set("commSource",e.sourceReady?"Built-in synthetic telemetry · read-only declared":"Synthetic read-only source declaration missing");
    set("commScenarioDescription",api.SCENARIOS[c.scenario]);
    set("commProfileLabel",c.profileName);
    set("commObjective",c.customerObjective);
    const reg=s.regulatory;
    set("commRegistryScope",reg.version+" · "+reg.jurisdiction+" · reviewed "+reg.reviewedOn+". "+reg.scope);
    $("commRegulatory").replaceChildren(...reg.references.map(r=>{
      const d=make("details","regulatory-reference");
      const a=make("a","","Official source");a.href=r.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";
      d.append(make("summary","",r.title+" — "+(r.kind==="guidance"?"Guidance":"Mandatory if applicable")),
        make("p","fine",r.id+" · "+r.clause+" · Owner review required"),
        ...[["Domain scope",r.domains.map(x=>api.PROFILES[x]).join("; ")],["Applicability",r.applicability],["Qualifying trigger",r.trigger],["Timing (reference only)",r.timing],["Evidence support",r.evidence],["Escalation",r.escalation]].map(([label,v])=>append(make("p"),make("strong","",label+": "),make("span","",v))),a);
      return d;
    }));
    $("commExclude").textContent=c.optionalExclusion?"Return optional spare to mapping inventory":"Explicitly exclude optional spare";
    set("commRecoveryPolicy",c.recoveryPolicy.version+" · illustrative reference proximity |x| interval ≤ "+c.recoveryPolicy.referenceProximity+" · "+c.recoveryPolicy.consecutiveReadings+" consecutive fresh readings. "+c.recoveryPolicy.model);
    set("commMonitorPolicy",c.monitoringPolicy.version+" · illustrative independent limit |x| ≤ "+c.monitoringPolicy.absoluteNormalizedLimit+". "+c.monitoringPolicy.reference+". "+c.monitoringPolicy.purpose);
    set("commScopeDecision",c.optionalExclusion||"Optional spare remains unresolved until you explicitly exclude it from synthetic scope.");
    $("commMeasurements").replaceChildren(table(
      ["Measurement / source","Native unit / expected","Normalization","Mapping","Status / reason"],
      c.measurements.map(m=>{
        const row=e.measurements.find(r=>r.id===m.id)||{status:"BLOCKED",reasons:["Invalid configuration"]};
        const status=make("span","tag "+(row.status==="MAPPED"?"pass":row.status==="EXCLUDED"?"unknown":"fail"),row.status);
        return [append(cell("", "check-name"),make("div","",m.name),make("small","muted",m.id+" · "+m.source+(m.mandatory?" · mandatory":" · optional"))),
          cell(m.unit+" / "+(m.expectedUnit??"unmapped")),
          cell("Center "+(m.center??"—")+"; scale "+(m.scale??"—")+"; uncertainty "+(m.uncertainty??"—")+"; normalized ±"+(row.normalizedUncertainty??"withheld")),
          cell(Number.isSafeInteger(m.node)?c.graph.nodes[m.node]:"Unmapped"),
          append(cell(""),status,...row.reasons.map(x=>make("div","check-details",x)))];
      })
    ));
    $("commGraph").replaceChildren(
      make("p","","Declared synthetic graph: "+c.graph.edges.map(([i,j,w])=>c.graph.nodes[i]+" ↔ "+c.graph.nodes[j]+" (weight "+w+")").join("; ")),
      append(make("details"),make("summary","","Inspect canonical graph matrix L"),detail("L",e.L))
    );
    $("commBounds").replaceChildren(metric("Degree bound d",e.degreeMax),metric("Normalized uncertainty u",e.uniformUncertainty),metric("Measurement curvature bound 2ud",e.measurementCurvatureBound));
    const cards=[];
    for(const coupling of c.couplings){
      const r=e.couplings.find(x=>x.id===coupling.id)||{passed:false,certificate:null,reason:"Invalid configuration"};
      const a=s.approvals.find(x=>x.id===coupling.id);
      const cert=r.certificate;
      const approval=make("input");approval.type="checkbox";approval.checked=a.approved;
      approval.disabled=!(e.mappingsReady&&r.passed);
      approval.id="commApprove-"+coupling.id;
      approval.addEventListener("change",()=>doAction(()=>session.approve(coupling.id,approval.checked)));
      const label=make("label","comm-approval");label.htmlFor=approval.id;
      label.append(approval,make("span","",a.approved?"Approved for current revision":"Approve this coupling for current synthetic revision"));
      const card=make("div","comm-certificate");
      const head=append(make("div","panel-head"),make("h3","",coupling.name),
        make("span","tag "+(r.passed?"pass":"fail"),r.passed?"Matrix certificate passes":"Certificate withheld"));
      card.append(head,make("p","",coupling.scope),make("p","fine","UCS29C.finite_certificate_sound · UCS29A.transport_curvature_difference"));
      if(cert){
        card.append(append(make("div","receipt-grid"),metric("LB = AL",cert.matrixIdentity?"Exact match":"Mismatch"),
          metric("Max absolute row sum / gain",cert.rowMax+" / "+cert.gain),metric("Transported error bound",r.transportBound??"Withheld")));
        const d=make("details");d.append(make("summary","","Inspect exact matrices B, A, LB and AL"),
          append(make("div","comm-matrix-grid"),detail("B",coupling.B),detail("A",coupling.A),detail("LB",cert.LB),detail("AL",cert.AL)),
          make("p","fine","Absolute row sums of A: "+cert.rowSums.join(", ")));
        card.append(d);
      }
      if(r.reason)card.append(make("p","message error",r.reason));
      card.append(label);cards.push(card);
    }
    $("commCertificates").replaceChildren(...cards);
    $("commGlobal").checked=s.scopeConfirmed;
    $("commGlobal").disabled=!e.mathematicalReady;
    $("commRun").disabled=!s.canCommission||!!s.receipt;
    $("commExport").disabled=!s.receipt;
    $("commStatus").className="statusbar"+(s.receipt||s.canCommission?"":" withheld");
    set("commResult",s.receipt?"Commissioned for synthetic simulation":s.canCommission?"Ready for synthetic commissioning":"Commissioning withheld");
    set("commResultDetail",s.receipt?"Current-revision receipt issued. Live monitoring remains disabled.":s.canCommission?"All current-revision approvals and declared prerequisites pass.":"Resolve every blocker and individually approve each selected coupling.");
    $("commBlockers").replaceChildren(...s.blockers.map(b=>make("li","",b)));
    $("commBlockers").classList.toggle("hidden",s.blockers.length===0);
    $("commLedger").replaceChildren(...s.events.slice(-12).map(x=>make("li","", "Revision "+x.revision+" · "+x.event)));
    monitor.sync();
  }
  for(const [id,label] of Object.entries(api.SCENARIOS)){const o=make("option","",label);o.value=id;$("commissionScenario").append(o);}
  for(const [id,label] of Object.entries(api.PROFILES)){const o=make("option","",label);o.value=id;$("commissionProfile").append(o);}
  $("commissionProfile").value="water";
  $("commissionProfile").addEventListener("change",()=>doAction(()=>{
    $("commissionScenario").value="nominal";session.load("nominal",$("commissionProfile").value);
  }));
  $("commissionScenario").value="nominal";
  $("commLoad").addEventListener("click",()=>doAction(()=>session.load($("commissionScenario").value,$("commissionProfile").value)));
  $("commExclude").addEventListener("click",()=>doAction(()=>session.excludeSpare(!session.snapshot().config.optionalExclusion)));
  $("commGlobal").addEventListener("change",()=>doAction(()=>session.confirmScope($("commGlobal").checked)));
  $("commRun").addEventListener("click",()=>doAction(()=>session.commission()));
  $("commExport").addEventListener("click",()=>doAction(()=>{
    const report=session.report(),blob=new Blob([JSON.stringify(report,null,2)+"\n"],{type:"application/json"});
    const uri=URL.createObjectURL(blob),a=make("a");a.href=uri;a.download="guardian-synthetic-commissioning-r"+report.revision+".json";
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(uri),1000);
  }));
  render();
})();
