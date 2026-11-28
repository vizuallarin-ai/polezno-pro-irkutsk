import assert from "node:assert/strict";
import test from "node:test";
import { buildCityMediaEditorialMetadata } from "../lib/city-media-editorial-metadata.mjs";

test("city photo credits keep adaptation notes out of visitor-facing text", () => {
  const metadata = buildCityMediaEditorialMetadata(
    { title: "Набережная Ангары в Иркутске", author: "Vyacheslav Argenberg" },
    "CC BY 4.0 — Creative Commons Attribution 4.0 International",
  );

  assert.equal(
    metadata.caption,
    "Набережная Ангары в Иркутске · Vyacheslav Argenberg · CC BY 4.0 — Creative Commons Attribution 4.0 International",
  );
  assert.equal(metadata.licenseText, "CC BY 4.0 — Creative Commons Attribution 4.0 International");
  assert.doesNotMatch(metadata.caption, /EXIF|WebP|ресайз|оптимизир/i);
  assert.doesNotMatch(metadata.licenseText, /EXIF|WebP|ресайз|оптимизир/i);
});
