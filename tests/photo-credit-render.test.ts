import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PhotoCredit } from "../components/visual/photo-credit";
import { hasReviewedOwnerPhotoCredits } from "../lib/owner-photo-acceptance.mjs";

const render = (props: Parameters<typeof PhotoCredit>[0]) => renderToStaticMarkup(createElement(PhotoCredit, props));
const owner = { alena: { photographer: "Анна Самойлова" } };

test("author-only credit has a visible byline and a separate accessible info trigger", () => {
  const html = render({ author: "Фото: Анна Самойлова", className: "photo-credit-overlay" });
  assert.ok(hasReviewedOwnerPhotoCredits(html, owner));
  assert.match(html, /class="photo-credit-group photo-credit-overlay"/);
  assert.match(html, /<span class="photo-credit-badge photo-credit-byline">Фото: Анна Самойлова<\/span>/);
  assert.match(html, /<button class="photo-credit-trigger"[^>]*aria-haspopup="dialog"[^>]*aria-label="Информация о фотографии\. Фото: Анна Самойлова"/);
  assert.match(html, /<dialog[^>]*>[\s\S]*?<dt>Автор<\/dt><dd>Анна Самойлова<\/dd>/);
  assert.equal(hasReviewedOwnerPhotoCredits(html.slice(html.indexOf("<dialog")), owner), false);
});

test("full record keeps exact title, author, source, license and modification available", () => {
  const html = render({ author: "Илья Киселёв", photoTitle: "Город", sourceLabel: "Архив", sourceUrl: "https://example.com/photo", license: "CC BY 4.0", modification: "Кадрировано" });
  assert.match(html, /Фото: Илья Киселёв/);
  assert.match(html, /<p class="photo-credit-dialog__title">Город<\/p>/);
  assert.match(html, /href="https:\/\/example.com\/photo"[^>]*>Архив<\/a>/);
  assert.match(html, /href="https:\/\/creativecommons.org\/licenses\/by\/4.0\/"[^>]*>CC BY 4.0<\/a>/);
  assert.match(html, /<dt>Изменения<\/dt><dd>Кадрировано<\/dd>/);
  assert.match(html, /aria-label="Закрыть сведения о фотографии"/);
});

test("linked cards retain their visible attribution and do not nest interactive controls", () => {
  const html = render({ author: "Анна Самойлова", sourceUrl: "https://example.com/photo", linked: true });
  assert.ok(hasReviewedOwnerPhotoCredits(html, owner));
  assert.doesNotMatch(html, /<button|<dialog|<a[\s>]/);
});

test("empty metadata does not invent credit and unsafe external URLs do not become links", () => {
  assert.equal(render({}), "");
  const html = render({ author: "Анна Самойлова", sourceUrl: "javascript:alert(1)", licenseUrl: "file:///private.txt" });
  assert.ok(hasReviewedOwnerPhotoCredits(html, owner));
  assert.doesNotMatch(html, /javascript:|file:\/\//);
});

test("known license link without a label is presented without inventing a license name", () => {
  const html = render({ licenseUrl: "https://example.com/usage" });
  assert.match(html, /href="https:\/\/example.com\/usage"[^>]*>Условия использования<\/a>/);
  assert.doesNotMatch(html, /Фото:/);
});
