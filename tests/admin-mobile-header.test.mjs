import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const css = read("../app/(payload)/custom.scss");
const narrow = css.split("@media (max-width: 480px)")[1];

test("native account and menu reserve reachable 44px targets before breadcrumb flexes", () => {
  assert.ok(narrow);
  assert.match(narrow, /\.app-header__mobile-nav-toggler,\s*\.app-header__account\s*\{[^}]*flex: 0 0 44px;[^}]*min-width: 44px;[^}]*min-height: 44px;/u);
  assert.match(narrow, /\.app-header__step-nav-wrapper\s*\{[^}]*flex: 1 1 0;[^}]*min-width: 0;[^}]*width: auto;/u);
  assert.match(narrow, /\.app-header__step-nav\s*\{[^}]*flex: 1 1 0;[^}]*min-width: 0;/u);
});

test("shrink breadcrumb links without masking header overflow or removing label content", () => {
  assert.match(narrow, /\.app-header__step-nav > a:not\(\.step-nav__home\),\s*\.app-header__step-nav > span\s*\{\s*min-width: 0;/u);
  assert.match(narrow, /\.app-header__step-nav > a:not\(\.step-nav__home\) > span\s*\{[^}]*text-overflow: ellipsis;/u);
  assert.match(narrow, /\.app-header__step-nav > \.step-nav__home\s*\{\s*flex-shrink: 0;/u);
  assert.doesNotMatch(narrow, /overflow(?:-x|-y)?:\s*hidden|display:\s*none|visibility:\s*hidden/u);
  assert.match(read("../app/(payload)/layout.tsx"), /import "\.\/custom\.scss";/u);
});
