import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=file=>readFileSync(new URL("../app/(site)/"+file,import.meta.url),"utf8");
test("public CMS indexes do not ship the empty release database as a frozen landing page",()=>{
  for(const file of ["page.tsx","about/page.tsx","about/guides/page.tsx","ar-postcards/page.tsx","events/page.tsx","explore/page.tsx","souvenirs/page.tsx"])assert.match(source(file),/export const dynamic = "force-dynamic"/,file);
});
test("published detail URLs can appear after build; unknown or unpublished objects still go through notFound",()=>{
  for(const file of ["ar-postcards/[slug]/page.tsx","events/[slug]/page.tsx","explore/photos/[slug]/page.tsx","souvenirs/[slug]/page.tsx","souvenirs/makers/[slug]/page.tsx"]){
    const text=source(file);assert.match(text,/export const dynamicParams = true/,file);assert.match(text,/if \(!\w+\) notFound\(\)/,file);
  }
  assert.match(source("explore/[slug]/page.tsx"),/generateStaticParams\(\)\s*\{[^}]*return \[\]/);
  assert.doesNotMatch(source("privacy/page.tsx"),/force-dynamic/);
});
