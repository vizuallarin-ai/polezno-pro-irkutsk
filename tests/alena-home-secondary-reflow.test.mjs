import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const home=read("../components/home/soft-heritage-home.module.css");
const markup=read("../components/home/soft-heritage-home.tsx");
const footer=read("../components/layout/footer.module.css");
const header=read("../components/layout/header-glass.module.css");

test("business layout constrains both the auto grid and action flex row",()=>{
  assert.match(home,/\.businessLinks\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(home,/\.businessLinks>div\{[^}]*flex-wrap:wrap;min-width:0;max-width:100%/);
  const a=home.match(/\.businessLinks :global\(a\.sh-button\)\{([^}]+)\}/)[1];
  for(const d of ["max-width:100%","min-width:0","min-height:44px","overflow-wrap:anywhere","white-space:normal"])assert(a.includes(d));
  assert.doesNotMatch(a,/overflow:hidden/);
  const block=markup.match(/<section data-home-section="business"([^]*?)<\/section>/)[1];
  assert.deepEqual([...block.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),[
   "/business?taskType=corporate_event&sourceBlock=home-business#business-form",
   "/contact?intent=walk&sourceBlock=home-birthday#lead-form",
   "/business?taskType=delegation&sourceBlock=home-business#business-form",
   "/business?taskType=consulting&sourceBlock=home-business#business-form",
   "/passport"
  ]);
});

test("secondary measured overflow uses scoped text reflow and target-preserving padding",()=>{
  assert.match(footer,/\.intro \{ margin-top: \.35rem; overflow-wrap: anywhere; \}/);
  assert.match(home,/\.about\.aboutFeature :global\(\.cta-primary\),\.about\.aboutFeature :global\(\.cta-secondary\)\{white-space:normal;min-height:44px;min-width:0;max-width:100%;overflow-wrap:anywhere\}/);
  assert.match(home,/\.about\.aboutFeature :global\(\.cta-primary\),\.about\.aboutFeature :global\(\.cta-secondary\)\{padding-inline:min\(1\.75rem,12\.5%\)\}/);
});

test("narrow header wraps brand and utility row without shrinking tap targets",()=>{
  const scope=header.match(/@media\(max-width:700px\)\s*\{([^]*?)\/\* The complete managed descriptor/)[1];
  assert.match(scope,/flex-wrap:wrap; height:auto; min-height:var\(--sh-header-panel-height\)/);
  assert.match(scope,/\.sh-header-brand\) \{ flex:1 1 7rem; min-width:0; \}/);
  assert.match(scope,/\.utilities \.tool \{ width:44px; height:44px; min-width:44px; min-height:44px; padding:0;/);
  assert.doesNotMatch(scope,/overflow:hidden|font-size:/);
  // 320px normal root: existing brand/3 icons fit; doubled root triggers wrap.
  assert(7*16+3*44+2*.25*16+.375*16<=284-2*.25*16);
  assert(7*32+3*44+2*.25*32+.375*32>248-2*.25*32);
});
