import assert from "node:assert/strict";
import test from "node:test";
import { isSafeRelativeLinkUrl } from "../payload/lexical/safe-relative-url";

test("accepts root-relative links with query strings and fragments", () => {
  assert.equal(isSafeRelativeLinkUrl("/explore/route?q=old-town#museum"), true);
});

test("accepts local fragment links", () => {
  assert.equal(isSafeRelativeLinkUrl("#history"), true);
});

test("rejects protocol-relative, backslash, whitespace and control-character URLs", () => {
  for (const url of ["//example.com", "/\\\\example.com", "/bad path", "/bad\u0000path"]) {
    assert.equal(isSafeRelativeLinkUrl(url), false, url);
  }
});

test("rejects schemes and origin escapes", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,hi", "https://evil.example/", "#bad\\\\evil"]) {
    assert.equal(isSafeRelativeLinkUrl(url), false, url);
  }
});
