#!/usr/bin/env python3
"""Local diagnostics, package verification, and loopback asset smoke test. No deployment."""
from pathlib import Path
import csv,json,subprocess,sys,socket,time,urllib.request,hashlib
from build import ROOT,APP,build,validate_frozen,validate_config,source_digest

def require(ok,msg):
    if not ok: raise RuntimeError(msg)

def test_js(path):
    r=subprocess.run(["node",str(path)],cwd=ROOT,check=True,capture_output=True,text=True)
    print(r.stdout.strip(),flush=True)
    return json.loads(r.stdout)

def main():
    validate_frozen();validate_config()
    catalogue=test_js(APP/"tests/test_catalogue.cjs")
    prior=test_js(APP/"tests/test_demo.cjs")
    interface=test_js(APP/"tests/test_demo_ui.cjs")
    advanced=[test_js(p) for p in sorted((APP/"advanced/tests").glob("*.cjs"))]
    require(catalogue["evaluations"]==180 and catalogue["counts"]=={"OBSERVABLE_SYMPTOM_FLAGGED":65,"INVALID_EVIDENCE_WITHHELD":26,"NOT_ASSESSED_REQUIRED_TELEMETRY_ABSENT":89},"Catalogue counters changed; investigate")
    require(catalogue["effectExactOnly"]==64 and catalogue["effectFWatch"]==65 and catalogue["referencePriorityOrAdvisoryCount"]==0,"Catalogue priorities changed")
    require(prior["runs"]==90 and interface["checks"]>=191,"Prior or UI coverage changed")
    results=json.loads((APP/"evidence/catalogue-results.json").read_text())["results"]
    with (APP/"evidence/catalogue-results.csv").open("w",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(results[0]));w.writeheader();w.writerows(results)
    # Verify reconstituted owner-reported audit transcript and delivered Lean source hashes.
    audit=json.loads((APP/"proofs/owner_compile_review.json").read_text())
    require(audit["expected_theorems"]==audit["matched_theorems"]==28 and audit["unexpected_axioms"]==0,"Unexpected Lean owner audit status")
    for n,digest in audit["source_sha256"].items():
        f=APP/"proofs"/Path(n).relative_to("lean")
        require(hashlib.sha256(f.read_bytes()).hexdigest()==digest,"Lean source mismatch: "+str(f))
    require("GCP10_LEAN_COMPILE_AXIOM_AUDIT_PASSED 28" in (APP/"proofs/owner_compile_audit.log").read_text(),"Owner audit success banner absent")
    result=build(False)
    local=ROOT/result["output"]
    sock=socket.socket();sock.bind(("127.0.0.1",0));port=sock.getsockname()[1];sock.close()
    proc=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1"],cwd=local,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(40):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/",timeout=.25) as r: require(b"Industry-specific threat scenarios" in r.read(),"Entry content missing")
                break
            except OSError:time.sleep(.1)
        else:raise RuntimeError("Loopback review server unavailable")
        for n in ["index.html","demo-core.js","threat-catalog.js","advanced/index.html","evidence/catalogue-results.csv","proofs/owner_compile_audit.log","release-info.json"]:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/{n}") as r: require(r.status==200 and r.read()==(local/n).read_bytes(),"Asset HTTP mismatch: "+n)
    finally:proc.terminate();proc.wait()
    receipt={"status":"CE04_LOCAL_PREFLIGHT_PASSED","source_sha256":source_digest(),"catalogue":catalogue,"previous":prior,"ui":interface,"advanced":advanced,"review_assets":result["assets"],"owner_reported_lean_audit":"28/28, no unexpected axioms","loopback_asset_smoke_test":"PASSED","actual_browser_rendered_here":False,"cloudflare_dry_run_performed":False,"git_or_cloudflare_deployed":False}
    (ROOT/"build-receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
    print(json.dumps({k:v for k,v in receipt.items() if k not in ("catalogue","previous","ui","advanced")},indent=2))
    print("CE04_LOCAL_PREFLIGHT_PASSED")

if __name__=="__main__":
    try:main()
    except Exception as e:print(str(e),file=sys.stderr);sys.exit(1)
