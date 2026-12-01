import assert from "node:assert/strict";
import { getPhotoArtifactAttribution } from "../lib/photo-artifact-attribution.ts";
import { buildCityMediaEditorialMetadata, isLegacyGeneratedCityMediaCaption, isLegacyGeneratedCityPhotoLicense } from "../lib/city-media-editorial-metadata.mjs";
import { readFile } from "node:fs/promises";
const photo = { title: "Фасад", author: "Автор" };
for (const [source, expected] of [
  ["CC BY 4.0", "CC BY 4.0 - Creative Commons Attribution 4.0 International"],
  ["CC BY-SA 4.0", "CC BY-SA 4.0 - Creative Commons Attribution-Share Alike 4.0 International"],
  ["CC BY 4.0 - Creative Commons Attribution 4.0 International", "CC BY 4.0 - Creative Commons Attribution 4.0 International"],
]) {
  const result = buildCityMediaEditorialMetadata(photo, source);
  assert.equal(result.licenseText, expected);
  assert.equal(result.caption, `Фасад · Автор · ${expected}`);
  assert.doesNotMatch(result.caption, /ресайз|WebP|оптимизировано/i);
}
console.log("city media editorial metadata: PASS");

const legacyPhoto = { title: "Набережная", author: "Автор" };
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Набережная · Автор · CC BY 4.0", "CC BY 4.0"), true);
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Набережная · Автор · CC BY 4.0 - Creative Commons Attribution 4.0 International · оптимизировано для сайта (ресайз, WebP)", "CC BY 4.0"), true);
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Набережная · Автор · CC BY 4.0 - Creative Commons Attribution 4.0 International · Downloaded verified Wikimedia Commons derivatives; EXIF orientation applied; resized within 1920x1280 and encoded as WebP quality 83. Attribution and license are retained in the manifest and Payload photo records.", "CC BY 4.0"), true);
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Набережная · Автор · CC BY 4.0 - Creative Commons Attribution 4.0 International", "CC BY 4.0"), false);
assert.equal(isLegacyGeneratedCityMediaCaption(legacyPhoto, "Подпись, изменённая владельцем", "CC BY 4.0"), false);
console.log("legacy caption guard: PASS");
assert.equal(isLegacyGeneratedCityPhotoLicense(legacyPhoto, "CC BY 4.0 - Creative Commons Attribution 4.0 International · Downloaded verified Wikimedia Commons derivatives; EXIF orientation applied; resized within 1920x1280 and encoded as WebP quality 83. Attribution and license are retained in the manifest and Payload photo records.", "CC BY 4.0"), true);
assert.equal(isLegacyGeneratedCityPhotoLicense(legacyPhoto, "CC BY 4.0 · Downloaded verified Wikimedia Commons derivatives; EXIF orientation applied; resized within 1920x1280 and encoded as WebP quality 83. Attribution and license are retained in the manifest and Payload photo records.", "CC BY 4.0"), true);
assert.equal(isLegacyGeneratedCityPhotoLicense(legacyPhoto, "CC BY 4.0 - Creative Commons Attribution 4.0 International · custom owner note", "CC BY 4.0"), false);
console.log("legacy photo-license guard: PASS");

const cityManifest = JSON.parse(await readFile(new URL("../docs/owner-content/licensed-city-media/manifest.json", import.meta.url), "utf8"));
const shareAlikePhotos = cityManifest.photos.filter((entry) => entry.license === "CC BY-SA 4.0" && entry.id !== "commons-irkutsk-130-quarter");
assert.equal(shareAlikePhotos.length, 4);
for (const entry of shareAlikePhotos) {
  assert.ok(entry.modification, `${entry.id} must publish its modification note`);
  assert.match(entry.modification, /CC BY-SA 4\.0/, `${entry.id} must identify the compatible adaptation license`);
  assert.ok(entry.sourceTitle && entry.sourcePage && entry.author && entry.licenseUrl, `${entry.id} attribution metadata is incomplete`);
}
assert.equal(getPhotoArtifactAttribution("commons-irkutsk-karl-marx-panorama-2025")?.sourceTitle, "Karla Marksa Street in Irkutsk (September 2025) - 0 1.jpg");
assert.match(getPhotoArtifactAttribution("commons-irkutsk-karl-marx-panorama-2025")?.modificationNote || "", /CC BY-SA 4\.0/);
assert.equal(getPhotoArtifactAttribution("commons-irkutsk-mauritanian-castle-museum")?.sourceTitle, "Иркутский областной краеведческий музей, угол. 16 января 2013.JPG");
assert.match(getPhotoArtifactAttribution("commons-irkutsk-mauritanian-castle-museum")?.modificationNote || "", /CC BY-SA 4\.0/);
assert.equal(getPhotoArtifactAttribution("owner-photo-101"), undefined);
console.log("CC BY-SA visitor attribution source metadata: PASS");
