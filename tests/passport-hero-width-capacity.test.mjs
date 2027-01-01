import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const css = read("app/design-system/soft-heritage.css");
const product = read("components/passport/passport-actions.module.css");
const view = read("components/passport/passport-experience.tsx");
test("fallback Passport hero fits the available track even when root text is enlarged", () => {
  const declaration = ".sh-public .passport-atlas .passport-hero-image { min-height: 0; min-width: 0; width: 100%; max-width: 100%; border: 1px solid rgb(255 255 255 / .76); border-radius: var(--sh-radius-card-a); }";
  assert.equal(css.split(declaration).length - 1, 1);
  assert.doesNotMatch(css, /\.passport-hero-image\s*\{\s*min-height:\s*22rem/u);
  assert.match(css, /@media \(min-width: 1024px\)\s*\{\s*\.sh-public \.passport-atlas \.passport-hero-image \{ min-height: 0; min-width: 0; width: 100%; \}/u);
  assert.match(css, /\.passport-hero-image \{ min-height: 0; border-radius: var\(--sh-radius-card-a\); \}/u);
  assert.match(css, /\.passport-hero-image \{ aspect-ratio: 2 \/ 1; \}/u);
});
test("product hero retains its native aspect and borderless frame; city fallback ratios and crop stay intact", () => {
  assert.match(product, /\.passport-hero-image\[data-passport-product-hero\]\)\s*\{\s*min-height: 0;\s*min-width: 0;\s*width: 100%;\s*border-width: 0;\s*\}/u);
  assert(view.includes("aspectRatio:passportAssetAspectRatio(productHero)"));
  assert(view.includes('aspect-[4/3] sm:aspect-[5/4] lg:aspect-[5/4]'));
  assert(view.includes('<PassportGallery items={[productHero]} naturalProductFrames heroOnly/>'));
  assert(view.includes('className="object-cover"'));
});
