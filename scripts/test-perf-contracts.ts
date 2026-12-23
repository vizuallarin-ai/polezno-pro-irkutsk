#!/usr/bin/env npx tsx
/**
 * PERF.1 deterministic regression contracts — no network, no Lighthouse flakiness.
 * Run: npm run test:perf
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(path.join(root, rel), "utf8");
}

function section(name: string) {
  console.log(`\n✓ ${name}`);
}

section("no site-wide opacity:0 page template");
assert.equal(
  existsSync(path.join(root, "app/(site)/template.tsx")),
  false,
  "app/(site)/template.tsx must stay deleted (hid content until JS)"
);

section("Metrika loads asynchronously only after explicit consent; no session replay");
const metrika = read("components/analytics/yandex-metrika.tsx");
assert.match(metrika, /script\.async\s*=\s*true/);
assert.match(metrika, /if \(choice !== "yes" \|\| !METRIKA_ID\) return;[\s\S]*?initialize\(w\)/);
assert.match(metrika, /webvisor:\s*false/);
assert.doesNotMatch(metrika, /webvisor:\s*true/);

section("approved typefaces are self-hosted and use font-display swap");
const fonts = read("app/fonts.css");
assert.match(fonts, /font-family:\s*['"]?Literata/);
assert.match(fonts, /font-family:\s*['"]?Golos Text/);
assert.doesNotMatch(fonts, /url\(https?:/);
for (const face of fonts.matchAll(/@font-face\s*\{([^}]+)\}/g)) {
  if (face[1].includes("woff2")) assert.match(face[1], /font-display:\s*swap/);
}

section("featured photos query is bounded");
const photos = read("lib/photos.ts");
assert.match(photos, /getFeaturedPhotos\s*=\s*cache/);
assert.match(photos, /options\?:\s*\{\s*limit\?:\s*number/);
assert.match(photos, /getPublishedPhotos\(undefined,\s*\{\s*limit:\s*limit\s*\+\s*12/);

section("request memoization for settings/nav");
assert.match(read("lib/site-settings.ts"), /export const getSiteSettings = cache\(/);
assert.match(read("lib/navigation.ts"), /export const getNavigation = cache\(/);

section("below-fold photo grids default to no priority");
const grid = read("components/visual/editorial-photo-grid.tsx");
assert.match(grid, /priorityCount\s*=\s*0/);
assert.match(read("components/sections/photos-preview.tsx"), /priorityCount=\{0\}/);

section("empty map catalog does not mount RouteMap");
const mapClient = read("components/routes/routes-page-client.tsx");
assert.match(mapClient, /if \(isCatalogEmpty\)/);
assert.match(mapClient, /<PrelaunchState surface="map"/);
assert.doesNotMatch(mapClient, /<RouteMap\b/);

section("Yandex Maps script loads async");
const mapsLoader = read("lib/yandex-maps-loader.ts");
assert.match(mapsLoader, /script\.async\s*=\s*true/);
assert.match(mapsLoader, /cache:\s*["']force-cache["']/);

section("optional smooth scrolling is not in the initial site-wide bundle");
const lenis = read("components/layout/lenis-provider.tsx");
assert.match(lenis, /import\("lenis"\)/);
assert.match(lenis, /active\?\.destroy/);
assert.match(lenis, /prefers-reduced-motion: no-preference/);
assert.doesNotMatch(lenis, /from "gsap/);

section("brand OG asset stays reasonable");
const og = path.join(root, "public/og-default.jpg");
assert.ok(existsSync(og));
const ogKb = statSync(og).size / 1024;
assert.ok(ogKb < 200, `og-default.jpg is ${ogKb.toFixed(1)} KB (budget < 200 KB)`);

section("GSAP scroll reveals do not blank on hydrate");
for (const file of [
  "components/sections/scenario-picker.tsx",
  "components/sections/social-proof.tsx",
  "components/sections/final-cta.tsx",
]) {
  assert.match(read(file), /immediateRender:\s*false/);
}

console.log("\nAll PERF.1 contract tests passed.\n");
