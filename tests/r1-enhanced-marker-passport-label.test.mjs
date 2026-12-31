import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("enhanced native marker aria-label preserves exact stamp capitalization at both positions",()=>{
 const engine=read("components/routes/r1-atlas-engine.js");
 const chunks=[...engine.matchAll(/marker\.setAttribute\("aria-label",([\s\S]*?)\);if\(p\.edge\)/gu)];assert.equal(chunks.length,1);
 const expr=chunks[0][1];
 for(const edge of [false,true])for(const hasStamp of [false,true]){
  const p={edge,p:{order:3,title:"Синтетическая остановка",hasStamp}};
  const actual=runInNewContext(expr,{p},{timeout:100});
  const expected=(edge?"За пределами карты: ":"Остановка ")+"3: Синтетическая остановка"+(hasStamp?", печать в Паспорт":"");
  assert.equal(actual,expected);
 }
 const jsx=read("components/routes/r1-interactive-atlas.tsx");
 assert.match(jsx,/aria-label=\{[^}]*\$\{p\.order\}[^}]*\$\{p\.title\}[^}]*\$\{p\.hasStamp\?", печать в Паспорт":""\}/u);
 assert.doesNotMatch(engine,/, печать в паспорт/u);
});
