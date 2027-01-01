import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const css = read("../components/home/soft-heritage-home.module.css");
const home = read("../components/home/soft-heritage-home.tsx");

test("hero and action grid use shrinkable tracks without reducing text or clipping content", () => {
  assert.match(css, /\.hero\{[^}]*display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.heroCopy\{[^}]*min-width:0/);
  assert.match(css, /\.heroActions\{[^}]*min-width:0/);
  assert.match(css, /\.heroActions\{display:grid;gap:var\(--space-2\);grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.heroActions :global\(a\.sh-button>span\)\{[^}]*min-width:0;max-width:100%;overflow-wrap:anywhere;white-space:normal/);
  assert.match(css, /@media\(max-width:600px\)\{\.heroActions :global\(a\.sh-button\)\{padding-inline:min\(1\.35rem,6\.75vw\)\}\}/);
  const scope = css.match(/\/\* Home hero reflow:[^]*?\/\* These controls/)[0];
  assert.doesNotMatch(scope, /overflow\s*:\s*hidden|font-size\s*:/);
  assert.match(scope, /text-align:center/);
});

test("320px ordinary root keeps normal shared padding while 200% root can reflow", () => {
  const horizontal = (w, root) => Math.min(1.35 * root, .0675 * w);
  assert.equal(horizontal(320,16), 1.35 * 16);
  assert.equal(horizontal(390,16), 1.35 * 16);
  assert(horizontal(320,32) < 1.35 * 32);
  assert(horizontal(390,32) < 1.35 * 32);
});

test("existing homepage CTA order and targets are unchanged", () => {
  const block = home.match(/<div className=\{styles\.heroActions\}>([^]*?)<\/div>/)?.[1];
  assert.ok(block);
  assert.deepEqual([...block.matchAll(/<ActionLink className=\{styles\.(\w+)\} href=(\{primaryHref\}|"\/[^"]+") label="([^"]+)"( variant="secondary")? \/>/g)].map(m=>m.slice(1,4)),[
    ["primaryButton","{primaryHref}","Выбрать экскурсию"],
    ["secondaryButton",'"/explore"',"Исследовать город"],
    ["secondaryButton",'"/passport"',"Паспорт путешественника"],
  ]);
});
