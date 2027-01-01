import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const css=readFileSync(new URL("../components/passport/passport-partner.module.css",import.meta.url),"utf8");
test("standalone directory and detail tracks can shrink without affecting embedded catalog",()=>{
 for(const cls of ["directoryPage","detailPage","directoryFilters","directoryFilters label"]){
  const rule=css.match(new RegExp("\\."+cls+" \\{([^}]+)\\}"))?.[1];
  assert.ok(rule,cls);assert.match(rule,/grid-template-columns: minmax\(0, 1fr\)/);
 }
 assert.match(css,/\.directoryPage > \*, \.detailPage > \*, \.directoryGrid > \* \{ min-inline-size: 0; \}/);
 assert.match(css,/\.directoryFilters input, \.directoryFilters select \{[^}]*min-height: 44px; min-inline-size: 0; max-inline-size: 100%; width: 100%; box-sizing: border-box/);
 assert.match(css,/@media \(min-width: 768px\) \{ \.directoryFilters \{ grid-template-columns: minmax\(0, 2fr\) minmax\(0, 1fr\) minmax\(0, 1fr\) auto/);
 assert.match(css,/\.directoryPage :global\(\.sh-button\), \.detailPage :global\(\.sh-button\) \{[^}]*min-block-size: 44px;[^}]*white-space: normal; overflow-wrap: anywhere/);
 assert.match(css,/\.multilineCopy \{ white-space: pre-line;/);
});
