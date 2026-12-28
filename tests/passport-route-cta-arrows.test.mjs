import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("priority Passport and route text actions do not append decorative arrows", () => {
  const files = [
    "components/passport/passport-experience.tsx",
    "components/passport/passport-partnership-entry.tsx",
    "components/routes/route-cta-block.tsx",
    "components/map/route-sidebar.tsx",
    "components/visual/editorial-card.tsx",
  ];
  for (const file of files) assert.doesNotMatch(read(file), /<(?:ArrowRight|ArrowUpRight)\b/u, file);
  const media = read("components/passport/passport-media.tsx");
  assert.doesNotMatch(media, /\u2192/u);
  assert.equal((media.match(/href="\/press"[^>]+>[^<]+<\/Link>/gu) || []).length, 2);
});

test("functional gallery and route disclosure arrows remain", () => {
  const gallery = read("components/passport/passport-gallery.tsx");
  assert.match(gallery, /<ChevronLeft\b/u);
  assert.match(gallery, /<ChevronRight\b/u);
  assert.match(read("components/routes/r1-route-handoff.tsx"), /<ChevronDown\b/u);
});
