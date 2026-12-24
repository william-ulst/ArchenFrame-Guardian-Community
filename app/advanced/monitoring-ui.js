/* ED06 browser adapter. No network, persistence, email delivery or operational actions. */
(function(){
  "use strict";
  const $=id=>document.getElementById(id),M=globalThis.GuardianMonitoring;
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
  const append=(e,...xs)=>{e.append(...xs);return e;};
  const set=(id,text)=>{$(id).textContent=text;};
  function table(headers,rows){
    const t=make("table"),head=make("thead"),tr=make("tr");
    tr.append(...headers.map(v=>make("th","",v)));head.append(tr);t.append(head);
    const body=make("tbody");body.append(...rows.map(row=>append(make("tr"),...row.map(v=>make("td","",v)))));t.append(body);
    return append(make("div","table-wrap"),t);
  }
  function metric(label,value){return append(make("div","metric"),make("small","",label),make("strong","",value??"Withheld"));}
  function download(name,type,contents){
    const blob=new Blob([contents],{type}),uri=URL.createObjectURL(blob),a=make("a");
    a.href=uri;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(uri),1000);
  }
  function attach(session,registry){
    let run=null,timer=null,selected="",lastAlertCount=0;
    const stopTimer=()=>{if(timer!==null){clearInterval(timer);timer=null;}};
    const current=()=>{try{session.report();return true;}catch(e){return false;}};
    function sync(){
      if(run&&!run.sync())stopTimer();
      render();
    }
    function render(){
      const available=current(),s=run?run.snapshot():null;
      if(s&&s.state!=="RUNNING")stopTimer();
      const active=s&&s.state==="RUNNING",validRun=s&&s.state!=="INVALIDATED"&&s.state!=="COMPLETE";
      const fresh=available&&(!s||validRun);
      $("monitorStart").disabled=!fresh||!!active;
      $("monitorStep").disabled=!fresh||!!active;
      $("monitorPause").disabled=!active;
      $("monitorNew").disabled=!available||!s||!!active;
      $("monitorExport").disabled=!s||s.readings.length===0;
      $("commMonitor").disabled=!available;
      set("monitorGate",available?"Current commissioning receipt available · synthetic simulation only":"Commission an environment in Setup & commissioning first.");
      set("monitorStatus",s?s.state+" · "+s.commissioning.config.profileName+" · revision "+s.commissioning.revision:"Awaiting a monitoring run");
      set("monitorStatusDetail",s?s.reason||(active?"Synthetic samples are evaluated approximately every two seconds while this page is open.":"Current receipt required before each reading."):"No monitoring is active.");
      set("monitorCount",s?s.readings.length+" / "+s.maxReadings:"0 / "+M.MAX_READINGS);
      set("monitorAlertCount",s?String(s.alerts.length):"0");
      const last=s?.readings.at(-1),r=last?.result,historical=s?.state==="INVALIDATED";
      set("monitorObservationStatus",last?(historical?"Historical (receipt withdrawn) — ":"")+M.LABELS[r.classification]:"No evaluated observation yet");
      $("monitorObservationStatus").className="monitor-result "+(!last||r.classification==="NO_DEVIATION_ESTABLISHED"?"neutral":"warn");
      set("monitorSampleDetail",last?"Sample "+last.sequence+" · "+last.timestamp+" · "+M.SCENARIOS[last.scenario]+" · untrusted local clock, UTC representation":"");
      $("monitorMetrics").replaceChildren(metric("Observed max |Lx|",r?.observedMaxCurvature),metric("Conditional curvature error bound",r?.curvatureBound),
        metric("Observed state all equal",r?.valid?(r.observedCommonMode?"Yes":"No"):"Withheld"),metric("Modeled relationship differences",r?.valid?String(r.affectedRelationships.length):"Withheld"));
      set("monitorQuality",r&&!r.valid?r.reasons.join("; "):"");
      const combined=last?.consolidated;
      set("monitorConsolidatedStatus",combined?(historical?"Historical — ":"")+combined.state.replaceAll("_"," "):"No consolidated reading yet");
      $("monitorConsolidatedStatus").className="monitor-result "+(combined?.priority||combined?.recoveryReview||combined?.state?.endsWith("WITHHELD")?"warn":"neutral");
      set("monitorConsolidatedDetail",combined?combined.reason+" · "+combined.version:"");
      $("monitorConsolidatedMetrics").replaceChildren(metric("Recovery-watch priority",combined?combined.priority?"Yes":"No":"—"),
        metric("Vector-only priority",combined?.vectorOnlyPriority===null||!combined?"Withheld":combined.vectorOnlyPriority?"Yes":"No"),
        metric("Raw statistical evidence",combined?.rawAdvisory===null||!combined?"Withheld":combined.rawAdvisory?"Retained":"No"),
        metric("Recovery review",combined?combined.recoveryReview?"Open":"Not open":"—"),
        metric("Renewed innovation",combined?combined.renewedWatchPriority?"Yes":"No":"—"),
        metric("Epoch / reading",combined?combined.epoch+" / "+combined.epochReading+" of "+combined.epochCap:"—"));
      const temporal=last?.temporal;
      set("monitorTemporalStatus",temporal?(historical?"Historical — ":"")+temporal.description:"No temporal reading yet");
      $("monitorTemporalStatus").className="monitor-result "+(temporal?.priority||temporal?.recoveryReview||temporal?.state?.endsWith("WITHHELD")?"warn":"neutral");
      set("monitorTemporalDetail",temporal?temporal.reason+" · "+temporal.calibrationVersion:"");
      const numeric=v=>typeof v==="number"&&Number.isFinite(v)?v.toFixed(3):"Withheld";
      $("monitorTemporalMetrics").replaceChildren(metric("Temporal priority",temporal?temporal.priority?"Yes":"No":"—"),
        metric("Raw temporal advisory",temporal?.rawTemporalAdvisory===true?"Retained":temporal?.rawTemporalAdvisory===false?"No":"Withheld"),
        metric("Joint score / entry threshold",temporal?.temporalEvidenceAvailable?numeric(temporal.jointScore)+" / "+numeric(temporal.jointThreshold):"Withheld"),
        metric("Recovery review",temporal?temporal.recoveryReview?"Open":"Not open":"—"));
      const event=s?.temporalEvents?.at(-1);
      set("monitorTemporalPreview",event?event.preview+" (Preview only; not delivered.)":"No temporal event.");
      $("monitorMeasurements").replaceChildren(...(r?.valid?[table(
        ["Observation","Native value","Normalized x ± u","Lx","Independent demo limit"],
        r.nodes.map(n=>[n.name,n.nativeValue+" "+n.unit,n.normalized+" ± "+n.uncertainty,n.curvature+(n.curvatureBeyondBound?" (beyond bound)":""),n.operatingStatus.replaceAll("_"," ")+" · |x| interval ["+n.absoluteInterval.join(", ")+"]"])
      )]:[]));
      $("monitorRelationships").replaceChildren(...(r?.valid?[table(
        ["Declared graph link","Weighted difference","Uncertainty bound","Evidence"],
        r.edges.map(e=>[e.fromName+" ↔ "+e.toName,e.weightedDifference,e.weightedUncertainty,e.beyondUncertainty?"Difference beyond uncertainty":"Not established"])
      )]:[]));
      $("monitorCouplings").replaceChildren(...(r?.valid?[table(
        ["Approved coupling","Transformed Lx","Conditional bound","Sample identity"],
        r.couplings.map(c=>[c.name,c.transformedCurvature.join(", "),c.errorBound,c.identityHolds?"Exact match":"Withheld"])
      )]:[]));
      const alerts=s?.alerts||[];
      if(alerts.length!==lastAlertCount){selected=alerts.at(-1)?.id||"";lastAlertCount=alerts.length;}
      const select=$("monitorAlertSelect");select.replaceChildren();
      for(const a of alerts){const option=make("option","",a.id+" · sample "+a.observation.sequence+" · "+M.LABELS[a.observation.result.classification]);option.value=a.id;select.append(option);}
      select.value=selected;select.disabled=alerts.length===0;
      const a=alerts.find(x=>x.id===selected);
      set("monitorEmailPreview",a?a.emailPreview:"No simulated advisory has been generated.");
      set("monitorEmailStatus",a?(historical?"Historical run · ":"")+"Preview only · not delivered · owner review required":"No preview");
      $("monitorEmailExport").disabled=!a;
      $("monitorHistory").replaceChildren(...(s?.readings.length?[table(["Sample / UTC display time","Scripted input","Exact assessment","Temporal status","Max |Lx|","Advisory"],
        s.readings.slice(-12).reverse().map(e=>[e.sequence+" · "+e.timestamp,M.SCENARIOS[e.scenario],M.LABELS[e.result.classification],e.temporal?.description||"Withheld",e.result.observedMaxCurvature??"Withheld",alerts.find(a=>a.observation.sequence===e.sequence)?.id||"—"])
      )]:[]));
      $("monitorEvents").replaceChildren(...(s?.events||[]).slice(-12).map(e=>make("li","",e.timestamp+" · "+e.event)));
      recovery.sync();
    }
    function action(fn){
      try{fn();set("monitorMessage","");}catch(e){stopTimer();try{run?.pause();}catch{}set("monitorMessage",e.message);}
      render();
    }
    function ensureRun(){if(!run){run=new M.Monitor(session,registry);selected="";lastAlertCount=0;}return run;}
    function tick(){action(()=>ensureRun().tick($("monitorScenario").value));}
    for(const [id,label] of Object.entries(M.SCENARIOS)){const o=make("option","",label);o.value=id;$("monitorScenario").append(o);}
    $("monitorScenario").value="nominal";
    $("monitorStart").addEventListener("click",()=>action(()=>{
      ensureRun().start();run.tick($("monitorScenario").value);
      if(run.snapshot().state==="RUNNING"&&timer===null)timer=setInterval(tick,2000);
    }));
    $("monitorStep").addEventListener("click",()=>action(()=>{ensureRun().start();run.tick($("monitorScenario").value);run.pause();}));
    $("monitorPause").addEventListener("click",()=>action(()=>{stopTimer();run?.pause();}));
    $("monitorNew").addEventListener("click",()=>action(()=>{
      if(run?.snapshot().state==="RUNNING")throw new Error("Pause the current run first");
      const next=new M.Monitor(session,registry);stopTimer();run=next;selected="";lastAlertCount=0;$("monitorScenario").value="nominal";
    }));
    $("monitorAlertSelect").addEventListener("change",()=>{selected=$("monitorAlertSelect").value;render();});
    $("monitorExport").addEventListener("click",()=>action(()=>{
      const s=run.report();download("guardian-synthetic-monitor-r"+s.commissioning.revision+".json","application/json",JSON.stringify(s,null,2)+"\n");
    }));
    $("monitorEmailExport").addEventListener("click",()=>action(()=>{
      const s=run.snapshot(),a=s.alerts.find(x=>x.id===selected);
      if(!a)throw new Error("No selected preview");
      download("guardian-"+a.id.toLowerCase()+"-email-preview.txt","text/plain",a.emailPreview+"\n");
    }));
    $("commMonitor").addEventListener("click",()=>{$("monitorNav").click();});
    document.addEventListener("visibilitychange",()=>{if(document.hidden&&run?.snapshot().state==="RUNNING")action(()=>{stopTimer();run.pause();});});
    const recovery=globalThis.GuardianRecoveryUI.attach(()=>run,scenario=>{
      if(!run||run.snapshot().state!=="PAUSED"||!run.sync())throw Error("Pause current simulation before recovery sampling");
      stopTimer();
      try{run.start();run.tick(scenario);}finally{run.pause();}
      $("monitorScenario").value=scenario;
      render();
    },registry);
    render();
    return Object.freeze({sync});
  }
  globalThis.GuardianMonitoringUI=Object.freeze({attach});
})();
