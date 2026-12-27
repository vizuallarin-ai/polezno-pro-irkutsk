import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PublicInfoIcon } from "../components/visual/public-info-icon";

const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("one decorative SVG glyph, the same size as the photo-credit reference", () => {
  const html = renderToStaticMarkup(createElement(PublicInfoIcon));
  assert.match(html, /<svg[^>]*width="16"[^>]*height="16"/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /focusable="false"/);
  assert.match(html, /<circle cx="12" cy="12" r="10"/);
  assert.doesNotMatch(html, />i<|\u24D8|\u2139/u);
});

test("both map disclosure buttons and photo credits use the reference glyph, preserving their distinct actions", () => {
  for (const [file, control] of [
    ["r1-interactive-atlas.tsx", "info"],
    ["r1-static-map.tsx", "infoId"],
  ] as const) {
    const source = read("components/routes/" + file);
    assert.ok(source.includes('className="public-info-trigger" aria-label="\u041e \u043a\u0430\u0440\u0442\u0435" aria-controls={' + control + '} aria-expanded={infoOpen}'));
    assert.match(source, /<PublicInfoIcon \/>/);
    assert.match(source, /href="https:\/\/www\.openstreetmap\.org\/copyright" target="_blank" rel="noopener noreferrer"/);
    assert.match(source, /\u00a9 OpenStreetMap contributors/);
    assert.doesNotMatch(source, />i<|\u24D8|\u2139/u);
  }
  const atlas = read("components/routes/r1-interactive-atlas.tsx");
  assert.match(atlas, /onClick=\{\(\)=>setInfoOpen\(v=>!v\)\}/);
  assert.match(atlas, /id=\{info\} hidden=\{!infoOpen\}/);
  assert.match(atlas, /href=\{R1_STATIC_SOURCE\} download/);
  const staticMap = read("components/routes/r1-static-map.tsx");
  assert.match(staticMap, /onClick=\{onToggleInfo\}/);
  const fallback = read("components/routes/landmark-scheme.tsx");
  assert.match(fallback, /id=\{infoId\} hidden=\{!infoOpen\}/);
  const photo = read("components/visual/photo-credit.tsx");
  assert.match(photo, /className="photo-credit-trigger" type="button" aria-haspopup="dialog"/);
  assert.match(photo, /<PublicInfoIcon \/>/);
  assert.match(photo, /if \(linked\) return <span/);
  assert.match(photo, /onClose=\{\(\) => trigger.current\?\.focus\(\)\}/);
});

test("common visual tokens retain a 44px target and 30px face; map focus is legible on white", () => {
  const css = read("app/design-system/soft-heritage.css");
  assert.match(css, /\.sh-public \.photo-credit-trigger,\.sh-public \.public-info-trigger\{[^}]*width:44px;height:44px;[^}]*color:#fff/);
  assert.match(css, /\.sh-public \.photo-credit-trigger::before,\.sh-public \.public-info-trigger::before\{[^}]*inset:7px;[^}]*border-radius:var\(--sh-radius-control\);[^}]*background:rgb\(var\(--brand-shadow-rgb\) \/ \.91\)/);
  assert.match(css, /\.sh-public \.public-info-trigger:focus-visible\{outline:2px solid var\(--sh-wave\)/);
  assert.match(css, /\.sh-public \.photo-credit-trigger:focus-visible\{outline:2px solid white/);
  assert.doesNotMatch(read("components/routes/r1-atlas.module.css"), /\.attribution button\{/);
  const fallback = read("components/routes/r1-static-map.module.css");
  assert.match(fallback, /container: r1-static-map \/ inline-size/);
  assert.match(fallback, /@container r1-static-map \(min-width: 420px\)/);
  assert.doesNotMatch(fallback, /\.infoButton/);
});
