import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCatalog, rankCatalog, type Source } from "../lib/search/catalog";
import { projectPublishedPartner } from "../lib/partner-public-projection";
import { readPartnerSearchFeed, PARTNER_SEARCH_LIMIT } from "../lib/search/partners";

const passport: Source = { kind: "passport", rows: ["project", "adult", "child"].map((key, i) => ({ id: i + 1, title: "Паспорт " + key, key, status: "published" })) };
// Synthetic unit fixtures use the six supplied public stamp labels; never a production data claim.
const fixtures = [
  ["Полезно.про.иркутск", "Полезно.про.иркутск\nИРКУТСК\nУсловия получения печатей уточняйте."],
  ["Ареал", "Печать «Ареал»\nУсловия получения печати уточняйте."],
  ["Дом Волконских", "Печать Дома Волконских\nУсловия получения печати уточняйте."],
  ["Дом Трубецких", "Печать Дома Трубецких\nУсловия получения печати уточняйте."],
  ["Дом архитектора", "Печать Дома архитектора\nУсловия получения печати уточняйте."],
];
const partners = fixtures.map(([name, stampConditions], i) => projectPublishedPartner({
  id: 100 + i, status: "published", name, stampConditions, category: 1,
  address: i ? "Адрес тестовый" : "", description: "Публичное описание",
  privateNote: "private-secret", logo: { visibility: "private", url: "private-url" },
  url: "https://example.invalid/private-url-not-indexed",
}, new Map([["1", "Музей"]]))!);
test("five native partner IDs and all six stamp labels resolve to canonical detail links", () => {
  const entries = buildCatalog([passport], partners);
  const items = entries.filter(e => e.kind === "partner");
  assert.equal(items.length, 5);
  assert.equal(new Set(items.map(e => e.id)).size, 5);
  assert.equal(new Set(items.map(e => e.href)).size, 5);
  for (const [i, queries] of [["Полезно.про.иркутск", "ИРКУТСК"], ["Печать Ареал"], ["Печать Дома Волконских"], ["Печать Дома Трубецких"], ["Печать Дома архитектора"]].entries()) {
    for (const query of queries) assert.ok(rankCatalog(entries, query, "partner").some(e => e.href === "/passport/partners/" + (100 + i)), query);
  }
  assert.equal(rankCatalog(entries, "Ареал", "partner")[0]?.href, "/passport/partners/101");
  assert.ok(items.every(e => e.related.includes("passport:stamps")));
  assert(!JSON.stringify(items).includes("private-secret"));
  assert(!JSON.stringify(items).includes("private-url"));
});
test("incomplete or absent passport, draft/demo, malformed ID and duplicate visible DTO fail closed", () => {
  for (const feeds of [[], [{ ...passport, rows: passport.rows.slice(0, 2) }]]) assert(!buildCatalog(feeds, partners).some(e => e.kind === "partner"));
  const [partner] = partners;
  const unsafe = [{ ...partner, status: "draft" }, { ...partner, demo: true }, { ...partner, id: "001" }, { ...partner, id: "x/y" }, { ...partner, id: "9999999999999999" }];
  assert(!buildCatalog([passport], unsafe).some(e => e.kind === "partner"));
  assert(!buildCatalog([passport], [partner, partner]).some(e => e.kind === "partner"));
});
test("bounded feed and explicit failed/limited outcomes never misrepresent an unavailable source", async () => {
  const empty = await readPartnerSearchFeed(async () => ({ partners: [], limited: false }));
  assert.deepEqual(empty, { partners: [], limited: false, failed: false });
  const failed = await readPartnerSearchFeed(async () => { throw new Error("unavailable"); });
  assert.deepEqual(failed, { partners: [], limited: false, failed: true });
  const limited = await readPartnerSearchFeed(async (limit) => {
    assert.equal(limit, PARTNER_SEARCH_LIMIT);
    return { partners, limited: true };
  });
  assert.equal(limited.limited, true);
  assert.equal(limited.failed, false);
  const many = Array.from({ length: PARTNER_SEARCH_LIMIT + 2 }, (_, i) => ({ ...partners[0], id: String(1000 + i) }));
  const overflow = await readPartnerSearchFeed(async () => ({ partners: many, limited: false }));
  assert.equal(overflow.partners.length, PARTNER_SEARCH_LIMIT);
  assert.equal(overflow.limited, true);
  assert.equal(buildCatalog([passport], many).filter(e => e.kind === "partner").length, PARTNER_SEARCH_LIMIT);
});
test("loader uses bounded text-only native projection and preserves search quality flags", () => {
  const source = readFileSync("lib/passport-public-data.ts", "utf8");
  const load = readFileSync("lib/search/load.ts", "utf8");
  assert.match(source, /depth: 0, pagination: true, limit/);
  assert.match(source, /select: \{ id: true, status: true, name: true, category: true, description: true, address: true, adult: true, child: true, stampConditions: true, stampLocation: true \}/);
  assert.match(load, /readPartnerSearchFeed\(getPublishedPartnersForSearch\)/);
  assert.match(load, /limited \|\|= partnerFeed.limited/);
  assert.match(load, /failed \|\|= partnerFeed.failed/);
});
