/* ED05 reference adapter. It never decides legal applicability, reportability, or compliance. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.GuardianRegulatory=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const domains=["power","banking","water","telecom","industry"];
  const tags=["disruption","availability","propagation","response","recovery"];
  const copy=x=>JSON.parse(JSON.stringify(x));
  const check=(ok,msg)=>{if(!ok)throw Error("Invalid regulatory registry: "+msg);};
  const plain=(v)=>typeof v==="string"&&v.trim().length>0&&v.length<=4000;
  function createRegistry(input){
    const data=copy(input);
    check(/^US-REFERENCE-\d+\.\d+\.\d+$/.test(data.version),"version");
    check(/^\d{4}-\d{2}-\d{2}$/.test(data.reviewedOn),"review date");
    check(plain(data.jurisdiction)&&plain(data.scope),"scope");
    check(Array.isArray(data.rules)&&data.rules.length>0&&data.rules.length<=1000,"rules");
    const seen=new Set();
    for(const r of data.rules){
      check(/^[A-Z0-9-]+$/.test(r.id)&&!seen.has(r.id),"duplicate or invalid ID");seen.add(r.id);
      check(["mandatory_if_applicable","guidance"].includes(r.kind),"kind");
      check(Array.isArray(r.domains)&&r.domains.length>0&&new Set(r.domains).size===r.domains.length&&r.domains.every(d=>domains.includes(d)),"domain");
      check(Array.isArray(r.tags)&&r.tags.length>0&&new Set(r.tags).size===r.tags.length&&r.tags.every(t=>tags.includes(t)),"tag");
      for(const k of ["title","authority","clause","sourceUrl","applicability","trigger","timing","evidence","escalation"])check(plain(r[k]),k);
      check(/^https:\/\/(?:www\.nerc\.com|[a-z0-9.-]+\.gov)\/[A-Za-z0-9_./#?=&%+-]+$/.test(r.sourceUrl),"approved reference URL format");
    }
    check(domains.every(d=>data.rules.some(r=>r.domains.includes(d))),"missing domain coverage");
    return Object.freeze({
      referencesFor(profile,observations=null){
        check(domains.includes(profile)||profile==="integrated","unknown profile");
        check(observations===null||(Array.isArray(observations)&&observations.every(t=>tags.includes(t))),"unknown observation tag");
        const refs=data.rules.filter(r=>(profile==="integrated"||r.domains.includes(profile))&&(observations===null||r.tags.some(t=>observations.includes(t))));
        return {version:data.version,reviewedOn:data.reviewedOn,jurisdiction:data.jurisdiction,scope:data.scope,profile,
          applicability:"OWNER_REVIEW_REQUIRED",reportability:"NOT_DETERMINED",compliance:"NOT_ASSESSED",automaticFiling:false,ownerThresholds:"NOT_CONFIGURED",
          references:copy(refs).map(r=>({...r,applicabilityStatus:"OWNER_REVIEW_REQUIRED",reportabilityStatus:"NOT_DETERMINED"}))};
      }
    });
  }
  return Object.freeze({createRegistry});
});
