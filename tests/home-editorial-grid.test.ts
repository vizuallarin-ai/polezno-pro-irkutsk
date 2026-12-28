import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path:string)=>readFileSync(new URL(path,import.meta.url),"utf8");
test("home layout opts in only Baikal and retains exact CTA destinations and business links",()=>{
 const home=read("../components/home/soft-heritage-home.tsx");const topic=read("../components/sections/home-topic-section.tsx");
 assert.match(home,/settings\.homeTopics\.baikal\}\s+editorialLayout/);
 for(const link of ["/contact?intent=baikal&sourceBlock=baikal#lead-form","/business?taskType=corporate_event&sourceBlock=home-business#business-form","/contact?intent=walk&sourceBlock=home-birthday#lead-form","/business?taskType=delegation&sourceBlock=home-business#business-form","/business?taskType=consulting&sourceBlock=home-business#business-form","/passport"])assert(home.includes(link),link);
 assert.match(home,/aria-labelledby="home-business-heading"/);assert.match(home,/id="home-business-heading"/);
 assert.match(topic,/editorialLayout \? \(photo \? "editorial-split" : "editorial-compact"\)/);
 assert.match(topic,/editorialLayout && !photo && <div[^>]*>\{extraBaikalCopy\}\{action\}/);
 assert.match(topic,/\(!editorialLayout \|\| photo\) && action/);
 assert.match(topic,/PhotoCredit/);
});
test("editorial left layout uses shared page grid and keeps functional control alignment",()=>{
 const css=read("../components/home/soft-heritage-home.module.css");
 assert.match(css,/\.baikal :global\(\.home-topic-editorial\)\{width:var\(--page-width\);[^}]*text-align:left/);
 assert.match(css,/\.finalInner\{width:var\(--page-width\)/);
 assert.match(css,/\.finalCta\{[^}]*text-align:left/);
 assert.match(css,/\.businessLinks a\{[^}]*text-align:center/);
 assert.match(css,/\.baikal :global\(\.home-topic-action\)\{[^}]*min-height:3rem/);
});
