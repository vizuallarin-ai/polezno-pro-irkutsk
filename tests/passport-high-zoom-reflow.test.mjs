import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const css = readFileSync(new URL("../components/passport/passport-actions.module.css", import.meta.url), "utf8");
const markup = readFileSync(new URL("../components/passport/passport-experience.tsx", import.meta.url), "utf8");
const scoped = css.slice(css.indexOf("/* Passport-only reflow:"));
test("passport content tracks shrink with responsive original column counts", () => {
  assert.match(scoped, /:global\(\.sh-public\) :global\(#main-content\) \.atlas > :is\(:global\(#inside\), :global\(#how\), :global\(#buy\)\) > div\s*\{\s*grid-template-columns: minmax\(0, 1fr\);\s*min-width: 0;/);
  assert.match(scoped, /@media \(min-width: 640px\)[\s\S]*?#how\) > div\s*\{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(scoped, /@media \(min-width: 768px\)[\s\S]*?#buy\) > div\s*\{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(scoped, /@media \(min-width: 1024px\)[\s\S]*?#how\) > div\s*\{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(scoped, /#versions\), :global\(#partners\)\) :is\(h2, h3, h4, p\)\s*\{[\s\S]*?overflow-wrap: anywhere;/);
});
test("edition selection adapts to text size and keeps touch targets", () => {
  assert.match(scoped, /passport-version-tabs\)\s*\{\s*grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 9rem\), 1fr\)\)/);
  assert.match(scoped, /passport-version-tabs\) > button\s*\{[\s\S]*?min-height: max\(44px, 2\.75rem\);[\s\S]*?overflow-wrap: anywhere;/);
  assert.match(markup, /aria-pressed=\{version === "adult"\}/);
  assert.match(markup, /aria-pressed=\{version === "child"\}/);
});
test("CTA reset and guide actions reflow locally without hiding or shrinking text", () => {
  assert.match(scoped, /:global\(\.sh-public\) :global\(#main-content\) \.atlas :global\(\.sh-button\)\s*\{[\s\S]*?min-height: max\(44px,[\s\S]*?overflow-wrap: anywhere;/);
  assert.match(scoped, /\.guideActions > :global\(\.sh-button\) \{ width: 100%; \}/);
  assert.match(scoped, /\.partnerFilterActions\s*\{\s*flex-wrap: wrap;/);
  assert.match(markup, /styles\.partnerFilterActions/);
  assert.match(markup, /onClick=\{reset\}/);
  assert.doesNotMatch(scoped, /overflow(?:-x)?:\s*hidden|display:\s*none|font-size\s*:|outline:\s*none/);
});
