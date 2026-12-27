import test from "node:test";
import assert from "node:assert/strict";
import { collectCompleteCityStories, cityStoryCatalogHref, cityStoryCatalogPage } from "../lib/city-stories";

const stories = [
  { id: "1", slug: "castle", category: "history", publishedAt: "2026-03-01", ready: true },
  { id: "2", slug: "karl-marx", category: "streets", publishedAt: "2026-02-01", ready: true },
  { id: "3", slug: "house", category: "architecture", publishedAt: "2026-04-01", ready: true },
  { id: "4", slug: "draft", category: "history", ready: false },
  { id: "5", slug: "history", category: "history", ready: true },
  { id: "6", slug: "photos", category: "streets", ready: true },
];
const project = (row: typeof stories[number]) => row.ready ? row : null;

test("all categories are present without featured filters; reserved and nonpublic rows excluded", async () => {
  const all = await collectCompleteCityStories(async page => ({ docs: stories, totalDocs: stories.length, hasNextPage: false, page }), project);
  assert.deepEqual(all.map(s => s.slug), ["house", "castle", "karl-marx"]);
  const view = cityStoryCatalogPage(all, undefined, undefined);
  assert.deepEqual(view.categories.map(c => c.slug), ["history", "architecture", "streets"]);
  assert(view.items.some(s => s.slug === "karl-marx"));
  assert.deepEqual(cityStoryCatalogPage(all, "history", undefined).items.map(s => s.slug), ["castle"]);
  assert.deepEqual(cityStoryCatalogPage(all, "streets", undefined).items.map(s => s.slug), ["karl-marx"]);
  assert.equal(cityStoryCatalogPage(all, "winter", undefined).total, 0);
});

test("readiness filtering only after complete paginated native read, deterministic pagination", async () => {
  const data = Array.from({length: 101}, (_, i) => ({ id: String(i + 1), slug: "story-" + i, category: i % 2 ? "streets" : "history", ready: true }));
  const calls: number[] = [];
  const all = await collectCompleteCityStories(async (page, limit) => {
    calls.push(page);
    return { docs: data.slice((page - 1) * limit, page * limit), totalDocs: data.length, hasNextPage: page * limit < data.length, page };
  }, project);
  assert.deepEqual(calls, [1,2,3]); assert.equal(all.length,101);
  const second = cityStoryCatalogPage(all, "streets", "2");
  assert.equal(second.page,2); assert.equal(second.total,50); assert.equal(second.items.length,12);
  assert(second.items.every(s => s.category === "streets"));
  assert.equal(cityStoryCatalogHref("streets",2), "/stories?category=streets&page=2");
  assert.equal(cityStoryCatalogHref(), "/stories");
  assert.equal(cityStoryCatalogPage(all, ["history"], "0").category, null);
  assert.equal(cityStoryCatalogPage(all, "unknown", "999999999").page, 9);
  assert.equal(cityStoryCatalogPage(all, null, ["2"]).page,1);
});

test("partial, duplicated, unavailable catalogue never resolves as empty", async () => {
  await assert.rejects(collectCompleteCityStories(async () => ({ docs: stories.slice(0,1), totalDocs: 4, hasNextPage: false }), project));
  await assert.rejects(collectCompleteCityStories(async () => ({ docs: [stories[0],stories[0]],totalDocs:2,hasNextPage:false }), project));
  await assert.rejects(collectCompleteCityStories(async () => { throw Error("offline"); }, project));
  assert.deepEqual(await collectCompleteCityStories(async () => ({ docs: [],totalDocs:0,hasNextPage:false }), project), []);
});
