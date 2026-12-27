import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("artifact includes existing owner worker and its runtime imports",()=>{
 const release=source("scripts/release-external.mjs");
 const allowlist=release.match(/const operationalScripts = \[[\s\S]*?\];/)?.[0];
 assert.ok(allowlist);assert.match(allowlist,/"scripts\/drain-owner-push\.mjs"/);
 assert.match(release,/const sourceRoots = \[[^\]]*"lib"/);
 const worker=source("scripts/drain-owner-push.mjs");
 assert.match(worker,/owner-push-config\.mjs/);assert.match(worker,/owner-push-delivery\.mjs/);
 assert.equal(JSON.parse(source("package.json")).dependencies["web-push"],"4.0.0");
 assert.match(worker,/OWNER_PUSH_DELIVERY_ENABLED!=="true"/);assert.match(worker,/process\.argv\.includes\("--execute"\)/);
 assert.match(worker,/--allow-production/);
});
