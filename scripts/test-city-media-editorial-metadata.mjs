import assert from "node:assert/strict";
import { buildCityMediaEditorialMetadata, isLegacyGeneratedCityMediaCaption } from "../lib/city-media-editorial-metadata.mjs";
const photo = { title: "Фасад", author: "Автор" };
for (const [source, expected] of [
  ["CC BY 4.0", "CC BY 4.0 — Creative Commons Attribution 4.0 International"],
  ["CC BY-SA 4.0", "CC BY-SA 4.0 — Creative Commons Attribution-Share Alike 4.0 International"],
  ["CC BY 4.0 — Creative Commons Attribution 4.0 International", "CC BY 4.0 — Creative Commons Attribution 4.0 International"],
]) {
  const result = buildCityMediaEditorialMetadata(photo, source);
  assert.equal(result.licenseText, expected);
  assert.equal(result.caption, `Фасад · Автор · ${expected}`);
  assert.doesNotMatch(result.caption, /ресайз|WebP|оптимизировано/i);
}
console.log("city media editorial metadata: PASS");

const legacyPhoto = { title: "Набережная", author: "Автор" };
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Набережная · Автор · CC BY 4.0", "CC BY 4.0"), true);
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Набережная · Автор · CC BY 4.0 — Creative Commons Attribution 4.0 International · оптимизировано для сайта (ресайз, WebP)", "CC BY 4.0"), true);
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Набережная · Автор · CC BY 4.0 — Creative Commons Attribution 4.0 International", "CC BY 4.0"), false);
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Подпись, изменённая владельцем", "CC BY 4.0"), false);
console.log("legacy caption guard: PASS");
