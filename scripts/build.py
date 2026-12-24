#!/usr/bin/env python3
"""Allowlisted, dependency-free static builds. No network calls or deployments."""
from pathlib import Path
import argparse, hashlib, json, shutil, sys
from html.parser import HTMLParser
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/"app"
SCRIPTS=ROOT/"scripts"
RELEASE="CE04.0"

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def require(ok,msg):
    if not ok: raise RuntimeError(msg)

def allowlist():
    names=json.loads((SCRIPTS/"asset-allowlist.json").read_text())
    require(isinstance(names,list) and len(names)==len(set(names)),"Invalid asset list")
    for n in names:
        p=Path(n); require(not p.is_absolute() and ".." not in p.parts and not any(x.startswith(".") for x in p.parts),"Unsafe path "+n)
        require((APP/p).is_file() and not (APP/p).is_symlink() and (APP/p).resolve().is_relative_to(APP),"Missing/unsafe asset "+n)
        require("tests" not in p.parts and not p.name.lower().startswith(("license","notice")),"Disallowed asset "+n)
    return names

def source_digest():
    # Bind the entire clean repository source (except owner-created approval, final grants,
    # output dirs, volatile build receipt, Git info, local caches). No credentials should exist.
    include=[]
    for p in sorted(ROOT.rglob("*")):
        rel=p.relative_to(ROOT)
        if any(x in {".git","dist","dist-review",".wrangler","node_modules","__pycache__"} for x in rel.parts): continue
        if not p.is_file() or rel.name in {"LICENSE","NOTICE","release.approval.json","build-receipt.json","SHA256SUMS.txt",".DS_Store"}: continue
        require(not p.is_symlink(),"Symlink not permitted: "+str(rel))
        require(not rel.name.startswith((".env",".dev.vars")) and p.suffix.lower() not in {".pem",".key",".p12",".pfx"},"Possible secret file: "+str(rel))
        include.append(str(rel)+"\0"+sha(p))
    return hashlib.sha256("\n".join(include).encode()).hexdigest()

def validate_frozen():
    for n,digest in json.loads((SCRIPTS/"frozen-source-sha256.json").read_text()).items():
        require(sha(APP/n)==digest,"Frozen mathematical/proof source changed: "+n)

def validate_config():
    expected={"wrangler.jsonc":("archenframe-guardian-community",True,"./dist"),"wrangler.review.jsonc":("archenframe-guardian-community-review",False,"./dist-review")}
    for filename,(name,route,directory) in expected.items():
        c=json.loads((ROOT/filename).read_text())
        require(set(c)=={"name","compatibility_date","workers_dev","preview_urls","assets"},"Unexpected Wrangler settings in "+filename)
        require(c["name"]==name and c["workers_dev"] is route and c["preview_urls"] is False and c["assets"]=={"directory":directory},"Unexpected target or routing in "+filename)

class AssetLinks(HTMLParser):
    def __init__(self,path,base): super().__init__();self.path=path;self.base=base;self.ids=set()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if "id" in a: require(a["id"] not in self.ids,"Duplicate ID "+a["id"]);self.ids.add(a["id"])
        if tag=="script": require(bool(a.get("src")),"Inline script not allowed")
        for k in ("src","href"):
            if k not in a: continue
            u=urlsplit(a[k]);v=u.path
            if tag=="script": require(k=="src" and not u.scheme and not u.netloc and v,"External/inline script not allowed")
            if not u.scheme and v and not u.netloc:
                dest=(self.base/v.lstrip("/") if v.startswith("/") else self.path.parent/v).resolve()
                require(dest.is_relative_to(self.base),"Asset link escapes root")
                if not v.endswith("/") and v!="/": require(dest.is_file(),"Missing local asset: "+a[k]+" in "+str(self.path))
        for key in a: require(not key.startswith("on"),"Inline event handler")

def check_output(output,expected_paths):
    actual={p.relative_to(output).as_posix() for p in output.rglob("*") if p.is_file()}
    require(actual==set(expected_paths),"Unexpected output inventory")
    for p in output.rglob("*.html"): h=AssetLinks(p,output);h.feed(p.read_text())
    headers=(output/"_headers").read_text()
    for needle in ("connect-src 'none'","frame-ancestors 'none'","nosniff","no-referrer"):
        require(needle in headers,"Required header absent")

def approval(digest):
    path=ROOT/"release.approval.json"
    require(path.exists(),"WITHHELD: release.approval.json is absent. No public build or license issued.")
    a=json.loads(path.read_text())
    for key in ("authority_to_license_all_included_source","reviewed_third_party_attribution_and_notices","browser_acceptance_completed","approve_public_apache_2_release"):
        require(a.get(key) is True,"WITHHELD: owner approval missing: "+key)
    require(a.get("release")==RELEASE and a.get("reviewed_source_sha256")==digest,"WITHHELD: approval is not bound to current source digest")
    holder=a.get("copyright_holder","").strip();third=a.get("third_party_notice_text","").strip()
    require(holder and "\n" not in holder and len(holder)<=200,"WITHHELD: enter exact copyright holder")
    require(third and len(third)<=15000,"WITHHELD: enter reviewed attribution/notice text (or explicit owner determination of none)")
    receipt=ROOT/"build-receipt.json"
    require(receipt.is_file(),"WITHHELD: run preflight first")
    r=json.loads(receipt.read_text())
    require(r.get("status")=="CE04_LOCAL_PREFLIGHT_PASSED" and r.get("source_sha256")==digest,"WITHHELD: source changed since successful preflight")
    return holder,third

def build(public=False):
    validate_frozen();validate_config()
    names=allowlist();digest=source_digest()
    grants=None
    if public: grants=approval(digest)
    target=ROOT/("dist" if public else "dist-review")
    stage=ROOT/(target.name+".tmp")
    if stage.exists(): raise RuntimeError("Remove previous temporary build directory first: "+str(stage))
    try:
        stage.mkdir()
        for n in names:
            dest=stage/n;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(APP/n,dest)
        shutil.copyfile(SCRIPTS/"headers.txt",stage/"_headers")
        shutil.copyfile(SCRIPTS/"404.html",stage/"404.html")
        paths=names+["_headers","404.html","release-info.json","asset-sha256.json"]
        if public:
            holder,third=grants
            lic=(ROOT/"licensing/APACHE-2.0.template.txt").read_text()
            notice=f"ArchenFrame Guardian Community Edition {RELEASE}\nCopyright 2026 {holder}\nLicensed under the Apache License, Version 2.0.\n\nThird-party notices (owner-reviewed):\n{third}\n"
            (stage/"LICENSE.txt").write_text(lic);(stage/"NOTICE.txt").write_text(notice)
            idx=stage/"index.html";text=idx.read_text().replace("CE04 · Private synthetic preview","CE04 · Community Edition").replace("Private review candidate ·","Community Edition evaluation ·").replace("Public Apache 2.0 release pending rights review and acceptance.",'Apache 2.0 licensed source. <a href="LICENSE.txt">LICENSE</a> · <a href="NOTICE.txt">NOTICE</a>.')
            require("Private synthetic preview" not in text and "pending rights review" not in text,"Unupdated public status");idx.write_text(text)
            idx=stage/"advanced/index.html";text=idx.read_text().replace("Private release candidate","Community Edition evaluation").replace("Local synthetic simulation only.","Synthetic simulation only.").replace("Public release pending browser acceptance and rights review.","No actual operating authorization or automatic email delivery.");idx.write_text(text)
            paths+=["LICENSE.txt","NOTICE.txt"]
        (stage/"release-info.json").write_text(json.dumps({"release":RELEASE,"mode":"OWNER_APPROVED_PUBLIC_BUILD" if public else "PRIVATE_LOCAL_REVIEW_ONLY","source_sha256":digest,"synthetic_only":True,"automatic_email_delivery":False,"live_telemetry":False,"deployment_performed":False},indent=2)+"\n")
        assets={n:sha(stage/n) for n in sorted(paths) if n!="asset-sha256.json"}
        (stage/"asset-sha256.json").write_text(json.dumps(assets,indent=2)+"\n")
        check_output(stage,paths)
        if target.exists(): shutil.rmtree(target)
        stage.rename(target)
        if public:
            shutil.copyfile(target/"LICENSE.txt",ROOT/"LICENSE")
            shutil.copyfile(target/"NOTICE.txt",ROOT/"NOTICE")
        return {"status":"PUBLIC_ASSETS_BUILT_NOT_DEPLOYED" if public else "PRIVATE_REVIEW_ASSETS_READY","output":target.name,"assets":len(paths),"source_sha256":digest,"deployment_performed":False}
    except Exception:
        if stage.exists():shutil.rmtree(stage)
        raise

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--public",action="store_true");p.add_argument("--print-source-digest",action="store_true");a=p.parse_args()
    try: print(source_digest() if a.print_source_digest else json.dumps(build(a.public),indent=2))
    except Exception as e: print(str(e),file=sys.stderr);sys.exit(2)
