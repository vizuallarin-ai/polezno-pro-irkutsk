import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("standalone recovery, alternate routes, and related content use button treatment",()=>{
 for(const [p,n] of [["components/routes/routes-page-client.tsx",1],["components/routes/route-detail-client.tsx",2],["components/forms/lead-form.tsx",2],["components/forms/business-form.tsx",2],["components/souvenirs/related-souvenirs-block.tsx",1]]){
  assert.ok((source(p).match(/sh-button sh-button--secondary min-h-\[44px\]/g)??[]).length>=n,p);
 }
 assert.match(source("components/photos/photo-detail-client.tsx"),/<summary className="sh-button sh-button--secondary min-h-11 cursor-pointer">/);
});
test("legal/source references and author/editorial prose remain as links and text",()=>{
 assert.match(source("components/forms/lead-form.tsx"),/href=\{privacyPolicyUrl\}[\s\S]{0,150}underline/);
 assert.match(source("components/photos/photo-detail-client.tsx"),/rel="license noreferrer" className="underline underline-offset-2"/);
 assert.match(source("components/routes/route-points-list.tsx"),/data-route-author-body/);
 assert.match(source("components/routes/route-points-list.tsx"),/data-route-editorial-note/);
});
