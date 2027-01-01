import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const shared=read("../app/design-system/soft-heritage.css");
const home=read("../components/home/soft-heritage-home.module.css");
const header=read("../components/layout/header-glass.module.css");

test("measured CTA text overflow is corrected at equal or higher specificity than shared main-content typography",()=>{
 assert.match(shared,/\.sh-public #main-content :where\(\.sh-button,\.cta-primary,\.cta-secondary,[^)]*\)\{[^}]*overflow-wrap:break-word/);
 assert.match(home,/:global\(#main-content\) \.businessLinks :global\(a\.sh-button\)\{overflow-wrap:anywhere;text-wrap:wrap\}/);
 assert.match(home,/:global\(#main-content\) \.about\.aboutFeature :global\(\.cta-primary\),:global\(#main-content\) \.about\.aboutFeature :global\(\.cta-secondary\)\{overflow-wrap:anywhere;text-wrap:wrap;white-space:normal\}/);
});

test("mobile wrapped brand can use full width; descriptor wraps without hiding or changing font",()=>{
 assert.match(shared,/\.sh-public \.sh-header-brand \{ max-width: calc\(100% - 4\.25rem\)/);
 const mobile=header.match(/@media\(max-width:700px\)\s*\{([^]*?)\/\* The complete managed descriptor/)[1];
 assert.match(mobile,/:global\(\.sh-public\) header\.glass :global\(\.sh-header-brand\) \{ max-width:100%; \}/);
 assert.match(mobile,/:global\(\.sh-public\) header\.glass :global\(\.sh-header-brand\) p \{ max-width:100%; white-space:normal; overflow-wrap:anywhere; \}/);
 assert.match(mobile,/\.utilities \.tool \{ width:44px; height:44px; min-width:44px; min-height:44px; padding:0;/);
 assert.doesNotMatch(mobile,/overflow:hidden|font-size:/);
});
