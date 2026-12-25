import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync,existsSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=new URL("../",import.meta.url);
const read=path=>readFileSync(new URL(path,root),"utf8");
const fontCss=read("app/fonts.css"),globals=read("app/globals.css");
function cssFiles(directory){
 return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
  const path=join(directory,entry.name);
  return entry.isDirectory()?cssFiles(path):entry.name.endsWith(".css")?[path]:[];
 });
}
test("approved true Prata400 + Golos400–600, local licensed fonts only",()=>{
 assert.match(globals,/--font-prata:\s*"Prata",\s*"Prata Fallback";/);
 assert.match(globals,/--font-golos:\s*"Golos Text",\s*"Golos Text Fallback";/);
 assert(!globals.includes("--font-literata"));
 assert.equal((fontCss.match(/font-family:Prata;font-style:normal;font-weight:400;/g)||[]).length,4);
 assert.equal((fontCss.match(/font-family:Golos Text;font-style:normal;font-weight:400 600;/g)||[]).length,4);
 for(const match of fontCss.matchAll(/url\((\.\/fonts\/[^)]+)\)/g))assert(existsSync(new URL("app/"+match[1].slice(2),root)));
 assert(existsSync(new URL("app/fonts-licenses/OFL-Prata.txt",root)));
 assert(existsSync(new URL("app/fonts-licenses/OFL-Golos-Text.txt",root)));
 const css=[...cssFiles(fileURLToPath(new URL("app/",root))),...cssFiles(fileURLToPath(new URL("components/",root)))];
 for(const path of css)assert(!/Literata|Cormorant/i.test(readFileSync(path,"utf8")),path+" references unapproved serif");
});
test("public known editorial shorthands use static actual weight, traveler shares tokens",()=>{
 for(const path of ["app/design-system/soft-heritage.css","components/home/soft-heritage-home.module.css","components/layout/footer.module.css"]){
  const css=read(path);
  assert(!/font:\s*(?:500|550|600|650|700)[^;{}]*var\(--sh-font-editorial\)/.test(css),path);
 }
 const traveler=read("components/traveler/traveler.module.css");
 assert.match(traveler,/\.brand\s*\{[^}]*font-family:\s*var\(--font-display\);[^}]*font-weight:\s*400;/);
 assert.match(traveler,/\.itemTitle\s*\{[^}]*400 clamp\(20px, 2\.2vw, 27px\)\/1\.25 var\(--font-display\);/);
});