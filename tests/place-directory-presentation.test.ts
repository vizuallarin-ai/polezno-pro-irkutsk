import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NoBreakGuestDuration } from "@/components/ui/no-break-guest-duration";
import { PlaceDirectoryCard } from "@/components/places/place-directory-card";
import type { PublicPlace } from "@/lib/route-place-source";

const fixture = { id: 1, title: "Улица Карла Маркса", slug: "karl-marx-street-irkutsk",
  address: "Иркутск", coordinates: { lat: 52.28, lng: 104.30 }, photos: [] } as unknown as PublicPlace;

test("duration is visually non-breaking; visible characters exactly preserved", () => {
  for (const range of ["2-5", "2–5", "2‑5", "2 – 5"]) {
    const text = `Маршрут на ${range} дней без штампов.`;
    const html = renderToStaticMarkup(createElement(NoBreakGuestDuration, { text }));
    assert(html.includes(`<span class="whitespace-nowrap">${range}</span>`));
    assert.equal(html.replace(/<[^>]*>/gu, ""), text);
  }
  assert.equal(renderToStaticMarkup(createElement(NoBreakGuestDuration,{text:"12-50"})),"12-50");
});

test("same card leads to a native place; no synthetic image, no extra CTA in a card",()=>{
  const html = renderToStaticMarkup(createElement(PlaceDirectoryCard,{place:fixture}));
  assert.match(html,/href="\/places\/karl-marx-street-irkutsk"/);
  assert.equal((html.match(/<a\b/gu) || []).length,1);
  assert.match(html,/<h2[^>]*>Улица Карла Маркса<\/h2>/u);
  assert(!html.includes("<img"));
  assert.match(renderToStaticMarkup(createElement(PlaceDirectoryCard,{place:fixture,heading:"h3"})),/<h3[^>]*>Улица Карла Маркса<\/h3>/u);
});

test("dedicated catalog has no excursion/provider dependency and separates empty from failed reads",()=>{
  const source = readFileSync(new URL("../app/(site)/places/page.tsx",import.meta.url),"utf8");
  assert.match(source,/await completePublicPlaces\(\)/);
  assert(!source.includes("getExperienceCatalog"));
  assert(!source.includes("DiscoverTourSection"));
  assert.match(source,/max-\[640px\]:text-\[clamp\(/);
  assert.equal((source.match(/<span className="whitespace-nowrap">\{titleWords\[[01]\]\}/g)||[]).length,2);
  assert.match(source,/places\.slice\(page\.start, page\.end\)/);
  assert.match(source,/robots: \{ index: false, follow: true \}/);
  assert.match(source,/sectionMetadata\(placeDirectoryHref\(page\.page\)/);
  assert(!source.includes(".catch("));
  const guest = readFileSync(new URL("../app/(site)/discover/[audience]/page.tsx",import.meta.url),"utf8");
  assert.match(guest,/id="places"/);
  assert.match(guest,/<PlaceDirectoryCard key=\{place.id\} place=\{place\} heading="h3"/);
  assert.match(guest,/href=\{placeCatalogHref\(page\.page \+ 1\)\}/);
  const sitemap = readFileSync(new URL("../app/sitemap.ts",import.meta.url),"utf8");
  assert.match(sitemap,/directoryReady: places\.length > 0/);
  assert.match(sitemap,/if \(directoryReady\) \{\s*conditionalSections\.push\(entry\("\/places"/u);
});

test("guest empty saved action opens native places, not an unrelated home anchor",()=> {
  const guestSaved = readFileSync(new URL("../components/traveler/guest-saved.tsx",import.meta.url),"utf8");
  assert.match(guestSaved,/href="\/places">\s*Найти место/u);
  assert(!guestSaved.includes('/#home-places'));
  const home = readFileSync(new URL("../components/home/soft-heritage-home.tsx",import.meta.url),"utf8");
  assert.match(home,/id="home-places"/);
});
