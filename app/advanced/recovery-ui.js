/* ED07 UI adapter. A single existing Monitor supplies all recovery observations. */
(function(){
  "use strict";
  const $=id=>document.getElementById(id),R=globalThis.GuardianRecovery,M=globalThis.GuardianMonitoring;
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
  const append=(e,...xs)=>{e.append(...xs);return e;};
  const set=(id,text)=>{$(id).textContent=String(text);};
  const labels={
    HISTORICAL_INVALIDATED:"Historical assessment — receipt or run changed",
    REEVALUATION_RECORDED:"Synthetic re-evaluation conditions recorded",
    PAUSE_FOR_REVIEW:"Pause monitoring for review",
    AWAITING_FRESH_EVIDENCE:"Awaiting fresh evidence",
    DATA_QUALITY_WITHHELD:"Data quality insufficient — assessment withheld",
    RECOVERY_CONDITIONS_NOT_MET:"Recovery conditions not met",
    READY_FOR_SYNTHETIC_REEVALUATION:"Ready for synthetic re-evaluation review",
    OBSERVING_CONSECUTIVE_EVIDENCE:"Observing consecutive qualifying readings"
  };
  function table(headers,rows){
    const t=make("table"),head=make("thead"),tr=make("tr");
    tr.append(...headers.map(v=>make("th","",v)));head.append(tr);t.append(head);
    const body=make("tbody");body.append(...rows.map(row=>append(make("tr"),...row.map(v=>make("td","",v)))));t.append(body);
    return append(make("div","table-wrap"),t);
  }
  function metric(label,value){return append(make("div","metric"),make("small","",label),make("strong","",value??"Withheld"));}
  function range(a){return a?.capability?a.capability.lower+"–"+a.capability.upper+" / "+a.capability.total:"Withheld";}
  function download(name,contents){
    const blob=new Blob([contents],{type:"application/json"}),uri=URL.createObjectURL(blob),a=make("a");
    a.href=uri;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(uri),1000);
  }
  function attach(getRun,step,registry){
    let assessment=null,selected="",knownRun=null,alertCount=0,reviewSequence=null;
    function render(){
      const run=getRun(),m=run?.snapshot(),alerts=m?.alerts||[];
      if(assessment&&!assessment.belongsTo(run))assessment.invalidate("Monitoring run replaced; assessment is historical. Export before replacing assessment.");
      if(run!==knownRun){knownRun=run;selected="";alertCount=0;}
      if(alertCount!==alerts.length){selected=alerts.at(-1)?.id||"";alertCount=alerts.length;}
      const selector=$("recoveryAlert");selector.replaceChildren();
      for(const a of alerts){const o=make("option","",a.id+" · sample "+a.observation.sequence+" · "+M.LABELS[a.observation.result.classification]);o.value=a.id;selector.append(o);}
      selector.value=selected;selector.disabled=alerts.length===0;
      const canOpen=!!m&&m.state==="PAUSED"&&m.readings.length<m.maxReadings&&alerts.some(a=>a.id===selected);
      $("recoveryOpen").disabled=!canOpen;
      $("monitorRecovery").disabled=alerts.length===0;
      set("recoveryGate",!m?"Start an approved monitoring run and generate a simulated advisory first.":
        m.state==="RUNNING"?"Pause the monitoring run before opening an assessment.":m.state==="INVALIDATED"?"Current commissioning changed; existing evidence is historical.":
        m.state==="COMPLETE"?"This run reached its sample cap; export existing evidence.":!alerts.length?"Generate a simulated advisory before starting post-disruption assessment.":
        "Select an advisory and open an assessment. Opening a new assessment replaces the prior in-memory assessment; export it first.");
      const s=assessment?.snapshot();
      const current=s?.currentGate&&!s.currentReceipt;
      if(!current||reviewSequence!==s.lastSequence){reviewSequence=null;$("recoveryReview").checked=false;}
      $("recoveryReview").disabled=!current;
      $("recoveryIssue").disabled=!current||reviewSequence!==s?.lastSequence;
      $("recoverySample").disabled=!s?.canSample;
      $("recoveryScenario").disabled=!s?.canSample;
      $("recoveryExport").disabled=!s;
      set("recoveryState",s?labels[s.state]:"No post-disruption assessment opened");
      $("recoveryState").className="monitor-result "+(s?.currentReceipt?"neutral":"warn");
      set("recoveryScope",s?s.commissioning.config.profileName+" · revision "+s.commissioning.revision+" · "+s.alert.id+
        " · fresh evidence after sample "+s.anchorSequence+" · latest sample "+s.lastSequence+" · "+s.remainingSampleSlots+" slots remaining":"");
      set("recoveryReason",s?.invalidReason||s?.latest?.reason||"");
      $("recoveryMetrics").replaceChildren(metric("Advisory sample: modeled envelope count",range(s?.advisoryAssessment)),
        metric("Latest sample: modeled envelope count",range(s?.latest)),
        metric("Latest conditional true max |Lx| upper bound",s?.latest?.trueCurvatureUpper),
        metric("Fresh qualifying streak",s?s.consecutivePassing+" / "+s.requiredConsecutive:"—"));
      const latest=s?.latest,c=latest?.capability;
      set("recoveryCapability",c?"Within: "+c.definiteWithin+" · exceeded: "+c.definiteExceeded+" · uncertain: "+c.uncertain+
        " · all-required condition: "+c.allRequired.replaceAll("_"," "):"Capability count withheld until complete current synthetic evidence is available.");
      $("recoveryNodes").replaceChildren(...(latest?.valid?[table(["Observation","Absolute normalized interval","Demo envelope","Reference proximity ≤ 1/4"],
        latest.nodeEvidence.map(n=>[n.name,"["+n.absoluteInterval.join(", ")+"]",n.operatingStatus.replaceAll("_"," "),n.referenceIntervalWithin?"Within":"Not established"])
      )]:[]));
      $("recoveryConditions").replaceChildren(...(latest?.valid?latest.conditions.map(c=>append(make("li",""),make("strong","",c.passed?"Satisfied — ":"Not satisfied — "),make("span","",c.description))):[]));
      $("recoveryGuidance").replaceChildren(...(s?.advisoryGuidance||[]).map(x=>make("li","",x)));
      $("recoveryTransport").replaceChildren(...(latest?.valid?[table(["Approved coupling","Conditional true max curvature upper bound"],latest.transportUpper.map(v=>[v.name,v.upper]))]:[]));
      $("recoveryHistory").replaceChildren(...(s?.fresh.length?[table(["Fresh sample / UTC display time","Scripted observation","Modeled envelope count","All sample conditions"],
        s.fresh.slice(-12).reverse().map(e=>[e.sequence+" · "+e.timestamp,M.SCENARIOS[e.scenario],range(e.assessment),e.assessment.recoverySamplePass?"Satisfied":e.assessment.valid?"Not satisfied":"Withheld"])
      )]:[]));
      set("recoveryReceipt",s?.currentReceipt?"SYNTHETIC_REEVALUATION_CONDITIONS_MET · sample "+s.currentReceipt.lastSequence+
        " · "+s.currentReceipt.issuedAt+" · no operational restoration authorization":
        s?.receipts.length?"Prior re-evaluation receipt retained as historical. Latest evidence requires a new review.":"No current re-evaluation receipt issued.");
      set("recoveryRegScope",s?s.regulatory.version+" · "+s.regulatory.jurisdiction+" · potential response/recovery references only. Applicability OWNER_REVIEW_REQUIRED; reportability NOT_DETERMINED; compliance NOT_ASSESSED.":"");
      $("recoveryRegulatory").replaceChildren(...(s?.regulatory.references||[]).map(v=>{
        const d=make("details","regulatory-reference"),a=make("a","","Official source");a.href=v.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";
        d.append(make("summary","",v.title+" — "+(v.kind==="guidance"?"Guidance":"Mandatory if applicable")),
          make("p","fine",v.id+" · "+v.clause),make("p","","Applicability: "+v.applicability),
          make("p","","Evidence: "+v.evidence),make("p","","Escalation: "+v.escalation),make("p","","Timing (reference only): "+v.timing),a);
        return d;
      }));
    }
    function action(fn){try{fn();set("recoveryMessage","");}catch(e){set("recoveryMessage",e.message);}render();}
    for(const [id,name] of Object.entries(R.RECOVERY_SCENARIOS)){const o=make("option","",name);o.value=id;$("recoveryScenario").append(o);}
    $("recoveryScenario").value="relation";
    $("recoveryAlert").addEventListener("change",()=>{selected=$("recoveryAlert").value;render();});
    $("recoveryOpen").addEventListener("click",()=>action(()=>{
      const next=new R.RecoverySession(getRun(),registry,selected);
      assessment=next;reviewSequence=null;$("recoveryScenario").value="relation";
    }));
    $("recoverySample").addEventListener("click",()=>action(()=>{
      if(!assessment?.snapshot().canSample||!assessment.belongsTo(getRun()))throw Error("Current paused monitoring run required");
      const scenario=$("recoveryScenario").value;
      if(!Object.hasOwn(R.RECOVERY_SCENARIOS,scenario))throw Error("Unknown recovery observation");
      step(scenario);
    }));
    $("recoveryReview").addEventListener("change",()=>action(()=>{
      const s=assessment?.snapshot();reviewSequence=$("recoveryReview").checked&&s?.currentGate&&!s.currentReceipt?s.lastSequence:null;
    }));
    $("recoveryIssue").addEventListener("click",()=>action(()=>{
      if(!assessment||reviewSequence===null)throw Error("Review current evidence first");
      assessment.issue($("recoveryReview").checked,reviewSequence);reviewSequence=null;
    }));
    $("recoveryExport").addEventListener("click",()=>action(()=>{
      const s=assessment.report();download("guardian-synthetic-recovery-r"+s.commissioning.revision+"-"+s.alert.id.toLowerCase()+".json",JSON.stringify(s,null,2)+"\n");
    }));
    $("monitorRecovery").addEventListener("click",()=>{$("recoveryNav").click();});
    $("recoveryMonitor").addEventListener("click",()=>{$("monitorNav").click();});
    render();
    return Object.freeze({sync:render});
  }
  globalThis.GuardianRecoveryUI=Object.freeze({attach});
})();
