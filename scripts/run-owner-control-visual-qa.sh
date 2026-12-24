#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/sbin:/usr/bin:/bin
sha="${1:-}"; [[ "$sha" =~ ^[a-f0-9]{40}$ ]]
qa="/root/.cache/irkportal-closeout-tools/owner-visual-${sha:0:8}"
private="/root/.cache/irkportal-closeout-tools/owner-visual-private-${sha:0:8}"
root=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-control-visual-polish-20261224
out=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Artifacts/product-evolution/OWNER_CONTROL_VISUAL
mkdir -p "$out"
test -s "$qa/.next/BUILD_ID"; test -s "$private/credentials.json"
cp "$root/scripts/test-owner-control-visual-e2e.mjs" "$qa/scripts/"
cd "$qa"
export OWNER_VISUAL_BASE="http://127.0.0.1:3176" OWNER_VISUAL_SHA="$sha" OWNER_VISUAL_CREDENTIALS="$private/credentials.json" OWNER_VISUAL_SCREENSHOTS="$out"
node scripts/test-owner-control-visual-e2e.mjs | tee "$out/owner-control-browser.json"
# Credential values stay within this process; never print them.
python3 - "$private/credentials.json" "$sha" "$out" <<'PY'
import os,sys,json,subprocess
credentials=json.load(open(sys.argv[1]));sha=sys.argv[2];out=sys.argv[3]
env=os.environ.copy()
for prefix in ("DEV05","DEV06"):
 env[prefix+"_BASE_URL"]="http://127.0.0.1:3176"
 env[prefix+"_EXPECTED_SHA"]=sha
 for role in ("owner","editor","developer"):
  env[prefix+"_"+role.upper()+"_EMAIL"]=credentials[role]["email"]
  env[prefix+"_"+role.upper()+"_PASSWORD"]=credentials[role]["password"]
# Add the same local-only route guard already used by DEV06 to the DEV05 QA harness.
script=open("scripts/admin-a2-registry-e2e.mjs").read()
needle='const context=await browser.newContext({viewport:{width:1440,height:900}});'
assert needle in script
script=script.replace(needle,needle+' await context.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());')
open("scripts/admin-a2-registry-e2e-local-only.mjs","w").write(script)
with open(out+"/DEV05-combined.json","w") as f: subprocess.run(["node","scripts/admin-a2-registry-e2e-local-only.mjs"],env=env,stdout=f,check=True)
with open(out+"/DEV06-combined.json","w") as f: subprocess.run(["node","scripts/admin-a2-viewport-e2e.mjs"],env=env,stdout=f,check=True)
print("Combined DEV05 + DEV06 browser replay PASS")
PY
