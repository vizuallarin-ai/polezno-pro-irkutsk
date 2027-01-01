import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../app/design-system/soft-heritage.css');
const headerCss = read('../components/layout/header-glass.module.css');
const header = read('../components/layout/header.tsx');
test('fallback Passport hero never uses an enlarged min-height to exceed its available width', () => {
  assert.match(css, /\.sh-public \.passport-atlas \.passport-hero-image\s*\{\s*min-height:\s*0;\s*min-width:\s*0;\s*width:\s*100%;\s*max-width:\s*100%/);
  assert.doesNotMatch(css, /\.passport-hero-image\s*\{\s*min-height:\s*22rem/);
});
test('wide-screen header chooses existing compact navigation by font-relative available width', () => {
  const scoped = headerCss.slice(headerCss.indexOf('/* The wide layout is selected'));
  assert.match(scoped, /@media \(min-width: 1280px\)/);
  assert.match(scoped, /container:\s*irk-header\s*\/\s*inline-size/);
  assert.match(scoped, /@container irk-header \(width < 80rem\)/);
  assert.match(scoped, /\.compactNavigation,[\s\S]*?\.contact\s*\{\s*display:\s*none/);
  assert.match(scoped, /\.menuTrigger\s*\{\s*display:\s*flex/);
  assert.match(scoped, /min-width:\s*44px;\s*min-height:\s*44px/);
  assert.match(scoped, /overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(scoped, /overflow(?:-x)?:\s*hidden|font-size\s*:/);
  assert.match(header, /glass\.tool, glass\.menuTrigger/);
  assert.match(header, /mobile\.drawerContact/);
});
test('drawer only closes on capacity change when its actual trigger is no longer visible', () => {
  assert.match(header, /if \(opener && !opener\.getClientRects\(\)\.length\) setIsOpen\(false\)/);
  assert.match(header, /new ResizeObserver\(closeOnDesktop\)/);
  assert.match(header, /capacityObserver\?\.disconnect\(\)/);
  assert.match(header, /document\.addEventListener\("focusin", containFocus\)/);
  assert.match(header, /event\.key === "Escape"/);
});

test('open wide dropdown closes on compact transition and restores a visible target', () => {
  assert.match(header, /if \(!open \|\| !trigger \|\| trigger\.getClientRects\(\)\.length\) return/);
  assert.match(header, /new ResizeObserver\(handleCapacity\)/);
  assert.match(header, /menu\?\.getClientRects\(\)\.length \? menu : search/);
  assert.match(header, /querySelectorAll<HTMLElement>\('\[aria-expanded="true"\]'\)\]\.some\(element => element\.getClientRects\(\)\.length > 0\)/);
  assert.match(header, /if \(opener\) capacityObserver\?\.observe\(opener\)/);
});