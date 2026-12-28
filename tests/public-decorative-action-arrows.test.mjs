import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const textActions = [
  "app/(site)/about/guides/page.tsx", "app/(site)/about/page.tsx", "app/(site)/ar-postcards/page.tsx",
  "app/(site)/excursions/[slug]/page.tsx", "app/(site)/not-found.tsx", "app/(site)/souvenirs/page.tsx",
  "app/(site)/souvenirs/success/page.tsx", "app/global-not-found.tsx", "components/ar-postcards/related-ar-postcard-block.tsx",
  "components/business/business-page-content.tsx", "components/cms/content-continue.tsx", "components/cms/related-blocks.tsx",
  "components/explore/explore-routes-preview.tsx", "components/explore/explore-sections.tsx", "components/photos/photos-page-client.tsx", "components/photos/photo-detail-client.tsx",
  "components/sections/explore-preview.tsx", "components/sections/photos-preview.tsx", "components/sections/souvenirs-preview.tsx",
  "components/souvenirs/maker-card.tsx", "components/visual/author-visual-block.tsx", "components/visual/route-visual-card.tsx",
];

test("audited public action labels and linked cards do not append ornamental arrows", () => {
  for (const file of textActions) assert.doesNotMatch(read(file), /<(?:ArrowRight|ArrowUpRight)\b/u, file);
  for (const file of ["app/(site)/discover/[audience]/page.tsx", "components/sections/place-links.tsx", "components/sections/places-preview.tsx"]) {
    assert.doesNotMatch(read(file), /\u2192/u, file);
  }
  assert.doesNotMatch(read("components/events/event-calendar.tsx"), /<ArrowRight size=\{14\}/u);
});

test("directional calendar, scroll, carousel and route controls remain", () => {
  const calendar = read("components/events/event-calendar.tsx");
  assert.match(calendar, /<ArrowLeft size=\{19\}/u);
  assert.match(calendar, /<ArrowRight size=\{19\}/u);
  assert.match(read("components/visual/city-hero-visual.tsx"), /<ArrowDown\b/u);
  assert.match(read("components/home/freshness-track.tsx"), /<ChevronRight\b/u);
  assert.match(read("components/routes/r1-route-explorer.tsx"), /<span>[^<]+<\/span> \u2192/u);
});

test("photo detail removes action ornaments but retains breadcrumb structure; place retains destination and back navigation", () => {
  const photo = read("components/photos/photo-detail-client.tsx");
  assert.doesNotMatch(photo, /import\s+\{\s*ArrowRight\s*\}/u);
  assert.equal((photo.match(/<li aria-hidden>\u2192<\/li>/gu) || []).length, 3);
  assert.match(photo, /href=\{`\/map\/\$\{relatedRoute.slug\}`\}/u);
  assert.match(photo, /href="\/map"/u);
  const place = read("components/places/place-detail.tsx");
  assert.match(place, /\{ru\(place.sourceRoute.title\)\}<\/a>/u);
  assert.doesNotMatch(place, /\{ru\(place.sourceRoute.title\)\}\s*\u2192/u);
  assert.match(place, /href=\{travelerMode\?"\/my\/places":"\/places"\}[^>]+>\u2190/u);
  assert.match(place, /travelerHref\(\{kind:"route",slug:place.sourceRoute.slug\}\)/u);
});

test("native traveler entry cards retain full internal link and label without ornamental trailing icon", () => {
  const page = read("app/(traveler)/my/page.tsx");
  assert.doesNotMatch(page, /ArrowRight/u);
  assert.match(page, /<Link prefetch=\{false\} className=\{styles.cityEntry\} href="\/my\/places">\s*<MapPinned aria-hidden="true" size=\{28\}\/>\s*<div><h3>[^<]+<\/h3><p>[^<]+<\/p><\/div>\s*<\/Link>/u);
  assert.match(page, /<Link prefetch=\{false\} className=\{styles.cityEntry\} href="\/my\/routes">\s*<Route aria-hidden="true" size=\{28\}\/>\s*<div><h3>[^<]+<\/h3><p>[^<]+<\/p><\/div>\s*<\/Link>/u);
  assert.match(read("components/traveler/traveler.module.css"), /\.cityEntry \{ display: grid; grid-template-columns: auto minmax\(0,1fr\);/u);
});
