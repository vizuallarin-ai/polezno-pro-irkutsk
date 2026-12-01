import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeRelativeSafeUrl } from "../payload/lexical/relative-safe-link-node";

const sanitize = (url: string) => sanitizeRelativeSafeUrl(url, (externalUrl) => {
  try {
    const parsedUrl = new URL(externalUrl);
    return ["http:", "https:", "mailto:", "sms:", "tel:"].includes(parsedUrl.protocol) ? externalUrl : "about:blank";
  } catch {
    return "https://";
  }
});

test("сохраняет внутренние URL в редакторе", () => {
  assert.equal(sanitize("/explore/ulitsa-karla-marksa-istoriya"), "/explore/ulitsa-karla-marksa-istoriya");
  assert.equal(sanitize("../explore/story"), "../explore/story");
  assert.equal(sanitize("?category=history"), "?category=history");
  assert.equal(sanitize("#sources"), "#sources");
});

test("оставляет допустимые внешние ссылки и блокирует опасные схемы", () => {
  assert.equal(sanitize("https://example.org/story"), "https://example.org/story");
  assert.equal(sanitize("mailto:hello@example.org"), "mailto:hello@example.org");
  assert.equal(sanitize("javascript:alert(1)"), "about:blank");
});
