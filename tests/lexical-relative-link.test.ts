import assert from "node:assert/strict";
import test from "node:test";
import {
  isSafeRelativeLinkUrl,
  sanitizeRelativeOrPayloadUrl,
} from "../payload/lexical/safe-relative-url";
import { findUnsafeLexicalLinkUrls } from "../payload/lexical/validate-safe-lexical-links";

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

test("preserves safe relative URLs and delegates other URLs to Payload sanitization", () => {
  const delegated: string[] = [];
  const sanitizeWithPayload = (url: string) => {
    delegated.push(url);
    return url.startsWith("https://") ? url : "about:blank";
  };

  assert.equal(
    sanitizeRelativeOrPayloadUrl(" /explore/old-town#history ", sanitizeWithPayload),
    "/explore/old-town#history",
  );
  assert.equal(
    sanitizeRelativeOrPayloadUrl("https://example.org/source", sanitizeWithPayload),
    "https://example.org/source",
  );
  assert.equal(
    sanitizeRelativeOrPayloadUrl("javascript:alert(1)", sanitizeWithPayload),
    "about:blank",
  );
  assert.deepEqual(delegated, [
    "https://example.org/source",
    "javascript:alert(1)",
  ]);
});

test("server validation accepts relative and HTTPS links while rejecting dangerous schemes", () => {
  const unsafe = findUnsafeLexicalLinkUrls({
    root: {
      children: [
        { type: "link", fields: { url: "/explore/history" } },
        { type: "link", fields: { url: "https://example.org/source" } },
        { type: "autolink", fields: { url: "javascript:alert(1)" } },
        { type: "link", fields: { url: "data:text/html,hi" } },
      ],
    },
  });

  assert.deepEqual(unsafe, ["javascript:alert(1)", "data:text/html,hi"]);
});

test("server validation rejects malformed or missing Lexical link URLs", () => {
  assert.deepEqual(findUnsafeLexicalLinkUrls({
    root: { children: [{ type: "link", fields: {} }] },
  }), [""]);
});
