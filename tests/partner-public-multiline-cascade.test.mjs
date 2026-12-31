import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const css=read("components/passport/passport-partner.module.css");
const globals=read("app/globals.css");
const heritage=read("app/design-system/soft-heritage.css");
const layout=read("app/(site)/layout.tsx");
const component=read("components/passport/passport-partner-card.tsx");
const baseRule=/\.multilineCopy\s*\{\s*white-space:\s*pre-line;\s*overflow-wrap:\s*anywhere;\s*min-width:\s*0;\s*\}/u;
const scopedRule=/:global\(\.sh-public\)\s+:global\(#main-content\)\s+\.multilineCopy\s*\{\s*overflow-wrap:\s*anywhere;\s*\}/u;
test("public layout and authored partner fields are the actual narrow scope",()=>{
 assert.match(layout,/<div className="sh-public">[\s\S]*?<main id="main-content"/u);
 assert.match(component,/<dd className=\{compact\.multilineCopy\}/u);
 assert.match(component,/compact\.multilineCopy/u);
 assert.match(css,baseRule);assert.match(css,scopedRule);
 assert.equal(css.match(/:global\(\.sh-public\)\s+:global\(#main-content\)\s+\.multilineCopy/gu)?.length,1);
 assert.doesNotMatch(css.match(scopedRule)[0],/!important|white-space|text-wrap|word-break/u);
});
test("source cascade specificity: actual public main paragraph/definition fields outrank base only",()=>{
 assert.match(globals,/#main-content p,\s*#main-content li,\s*#main-content dd\s*\{\s*overflow-wrap:\s*normal;/u);
 assert.match(heritage,/\.sh-public #main-content :where\(p,li,dd,figcaption,\.e5-topic-description,\.e5-story-deck,\.e5-article-subtitle\)\s*\{[^}]*overflow-wrap:break-word/u);
 // CSS Modules preserves wrapper specificity and replaces only the local class.
 // :where has zero specificity. This static model checks both competing rules,
 // not their stylesheet order; the actual browser computed style gate is separate.
 const candidates=[{specificity:[0,1,0],value:"anywhere"},{specificity:[1,0,1],value:"normal"},{specificity:[1,1,0],value:"break-word"}];
 const local={specificity:[1,2,0],value:"anywhere"};
 const cmp=(a,b)=>a.specificity.findIndex((x,i)=>x!==b.specificity[i])<0?0:a.specificity[a.specificity.findIndex((x,i)=>x!==b.specificity[i])]-b.specificity[a.specificity.findIndex((x,i)=>x!==b.specificity[i])];
 const winner=xs=>[...xs].sort(cmp).at(-1).value;
 assert.equal(winner(candidates),"break-word");
 assert.equal(winner([...candidates,local]),"anywhere");
 assert.equal(winner([local,...candidates]),"anywhere");
});
