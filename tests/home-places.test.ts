import assert from "node:assert/strict";
import test from "node:test";
import { selectHomePlaces } from "../lib/home-places";

test("homepage publishes only explicitly selected places, without requiring an article", () => {
  const places = selectHomePlaces([{ id: 1, title: "Место", description: "Описание" }], []);
  assert.equal(places.length, 1);
  assert.equal(places[0].title, "Место");
  assert.equal(places[0].slug, undefined);
});

test("only a published ready article may add a link to a selected place", () => {
  const places = selectHomePlaces([{ id: 1, title: "Место" }], [
    { title: "Черновик", slug: "draft", status: "draft", _status: "draft", relatedPlaces: [1] },
    { title: "Другая история", slug: "other", status: "published", _status: "published", relatedPlaces: [2] },
    { title: "История", slug: "story", status: "published", _status: "published", relatedPlaces: [1] },
  ]);
  assert.deepEqual(places.map(({ id, slug }) => ({ id, slug })), [{ id: "1", slug: "story" }]);
});

test("a repeated place has one stable destination independent of its story", () => {
  const place = { id: 8, slug: "museum", title: "Музей" };
  const places = selectHomePlaces([place, place], [
    { title: "История", slug: "history", status: "published", _status: "published", relatedPlaces: [place] },
  ]);
  assert.deepEqual(places.map(p => [p.placeSlug, p.slug]), [["museum", "history"]]);
});
