import assert from "node:assert/strict";
import test from "node:test";
import { excursionToExperience } from "../lib/experiences";
import { sameVenue } from "../lib/discovery";

test("the 1–2 hour choice excludes unknown and out-of-range durations", () => {
  for (const duration of [null, 59, 60, 120, 121]) {
    const item = excursionToExperience({
      id: 1, title: "Тест", shortDescription: "Описание", format: "walking", slug: "test", duration,
    });
    assert.equal(item.filters.includes("1-2h"), duration === 60 || duration === 120);
    assert.ok(item.filters.includes("guided"));
    assert.equal(item.isSelfGuided, false);
  }
});

test("venue matches require the whole name, allowing typography differences", () => {
  assert.ok(sameVenue("Музей - усадьба", "Музей — усадьба"));
  assert.equal(sameVenue("Музей", "Площадь у музея"), false);
  assert.equal(sameVenue("", ""), false);
});
