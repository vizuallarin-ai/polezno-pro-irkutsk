import assert from "node:assert/strict";
import test from "node:test";
import type { Payload } from "payload";
import { readPublicPlaceSelection } from "@/lib/discovery";

const privatePhoto = { image: { id: 11, visibility: "private", url: "/api/media/file/private.png", alt: "PRIVATE" }, caption: "PRIVATE" };
const publicPhoto = { image: { id: 12, visibility: "public", url: "/api/media/file/public.png", alt: "Public", sourceReference: "PRIVATE RAW" }, caption: "Public credit" };
const docs = [
  { id: 1, slug: "private-only", title: "Private only", photos: [privatePhoto] },
  { id: 2, slug: "public-place", title: "Public place", photos: [privatePhoto, publicPhoto] },
  { id: 3, slug: "address-place", title: "Address place", address: "Public address", photos: [privatePhoto] },
];
const fixture = (rows = docs, totalDocs = rows.length, hasNextPage = false) => ({
  findGlobal: async () => ({ homeContent: { sections: { places: [1, 2, 3] } } }),
  find: async () => ({ docs: rows, totalDocs, hasNextPage }),
}) as unknown as Payload;

test("both discovery and strict guest catalog preserve public media projection", async () => {
  for (const strict of [false, true]) {
    const result = await readPublicPlaceSelection(fixture(), strict);
    assert.deepEqual(result.map(p => p.id), [2, 3]);
    assert.deepEqual(result[0].photos, [{ image: { id: 12, visibility: "public", url: "/api/media/file/public.png", alt: "Public", caption: undefined }, caption: "Public credit", id: undefined }]);
    assert.deepEqual(result[1].photos, []);
    assert(!JSON.stringify(result).includes("PRIVATE"));
  }
});

test("guest strict native completeness rejects incomplete snapshots before filtering", async () => {
  await assert.rejects(readPublicPlaceSelection(fixture(docs.slice(0, 2), 3, true), true), /incomplete/);
  const ordinary = await readPublicPlaceSelection(fixture(docs.slice(0, 2), 3, true), false);
  assert.deepEqual(ordinary.map(p => p.id), [2]);
});
