import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const a=read("components/passport/passport-actions.module.css"),p=read("components/passport/passport-partner.module.css"),tsx=read("components/passport/passport-experience.tsx");
test("only witnessed narrow Passport grid tracks and children shrink",()=>{
 const scoped=a.slice(a.indexOf("/* Narrow Passport grid tracks"));
 assert.match(scoped,/@media \(max-width: 639px\)/u);
 assert.match(scoped,/:global\(#about\),\s*[^{}]+:global\(#how\) > div\s*\{\s*grid-template-columns: minmax\(0, 1fr\);\s*min-width: 0;/u);
 assert.match(scoped,/:global\(#about\) > \*,\s*[^{}]+:global\(#how\) > div > \*\s*\{\s*min-width: 0;/u);
 assert.doesNotMatch(scoped,/overflow\s*:|overflow-x\s*:|font-size|display:\s*none|!important/u);
 assert.match(tsx,/id="about" className="passport-about[^"]*\bgrid\b/u);
 assert.match(tsx,/id="how"[^>]*>[\s\S]*?sm:grid-cols-2[\s\S]*?lg:grid-cols-3/u);
});
test("directory parent and native filters shrink; existing responsive tracks remain",()=>{
 assert.match(p,/\.directoryPage\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\); min-inline-size: 0;/u);
 assert.match(p,/\.directoryPage > \*, \.detailPage > \*, \.directoryGrid > \* \{ min-inline-size: 0; \}/u);
 assert.match(p,/\.directoryFilters\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\); min-inline-size: 0;/u);
 assert.match(p,/\.directoryFilters label\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*min-width: 0;/u);
 const control=p.match(/\.directoryFilters input, \.directoryFilters select\s*\{[^}]+\}/u)[0];
 assert.match(control,/min-height: 44px; min-inline-size: 0; max-inline-size: 100%; width: 100%; box-sizing: border-box;/u);
 assert.doesNotMatch(control,/overflow\s*:|overflow-x\s*:|font-size|display:\s*none|!important/u);
 assert.match(p,/@media \(min-width: 768px\) \{ \.directoryFilters \{ grid-template-columns: minmax\(0, 2fr\) minmax\(0, 1fr\) minmax\(0, 1fr\) auto; \} \}/u);
 assert.match(p,/:global\(\.sh-public\) :global\(#main-content\) \.multilineCopy \{ overflow-wrap: anywhere; \}/u);
});
