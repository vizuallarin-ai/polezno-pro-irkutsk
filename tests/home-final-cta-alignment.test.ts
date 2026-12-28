import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),"utf8");

test("desktop final CTA shares a grid row between heading and actions, with a separate eyebrow",()=>{
 const css=read("../components/home/soft-heritage-home.module.css");
 const scope=css.match(/@media\(min-width:900px\)\{\s*\.finalInner\{[^}]*\}\s*\.finalCopy\{[^}]*\}\s*\.finalCopy>\.eyebrow\{[^}]*\}\s*\.finalCopy>h2\{[^}]*\}\s*\.finalActions\{[^}]*\}\s*\}/)?.[0]??"";
 assert.match(scope,/\.finalInner\{grid-template-columns:minmax\(0,1fr\) auto;gap:var\(--space-3\) clamp\(1rem,3vw,2rem\)\}/);
 assert.match(scope,/\.finalCopy\{display:contents\}/);
 assert.match(scope,/\.finalCopy>\.eyebrow\{grid-column:1\/-1;grid-row:1;margin:0\}/);
 assert.match(scope,/\.finalCopy>h2\{grid-column:1;grid-row:2;min-width:0\}/);
 assert.match(scope,/\.finalActions\{grid-column:2;grid-row:2;max-width:25rem\}/);
 assert.match(css,/\.finalInner\{width:var\(--page-width\);margin-inline:auto;display:grid;grid-template-columns:minmax\(0,1fr\);gap:var\(--space-4\);align-items:center\}/);
 assert.match(css,/\.finalActions\{display:grid;justify-items:stretch\}/);
 assert.equal((css.match(/\.finalCopy\{display:contents\}/g)??[]).length,1);
});

test("final CTA keeps the original document and action order and destination contract",()=>{
 const home=read("../components/home/soft-heritage-home.tsx");
 const block=home.match(/<section data-home-section="contact"[\s\S]*?<\/section>/)?.[0]??"";
 assert.match(block,/aria-labelledby="final-title"/);
 assert.match(block,/<div className=\{styles.finalCopy\}><p className=\{styles.eyebrow\}>[\s\S]*?field="home_final_eyebrow"[\s\S]*?<h2 id="final-title">[\s\S]*?field="home_final_heading"[\s\S]*?<div className=\{styles.finalActions\}>/);
 assert.match(block,/<ActionLink className=\{styles.finalPrimary\} href=\{primaryHref\}[\s\S]*?<ActionLink className=\{styles.finalSecondary\} href="\/contact"[\s\S]*?variant="secondary"/);
});
