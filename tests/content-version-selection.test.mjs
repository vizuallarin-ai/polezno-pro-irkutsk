import assert from "node:assert/strict";
import test from "node:test";
import { shouldNormalizeVersionDocument } from "../lib/typography/content-version-selection.mjs";

test("versioned published query skips draft-only fallback records", () => {
  assert.equal(shouldNormalizeVersionDocument({ _status: "draft" }, { hasDrafts: true, draft: false }), false);
});

test("versioned draft query selects a draft and skips published fallback", () => {
  assert.equal(shouldNormalizeVersionDocument({ _status: "draft" }, { hasDrafts: true, draft: true }), true);
  assert.equal(shouldNormalizeVersionDocument({ _status: "published" }, { hasDrafts: true, draft: true }), false);
});

test("versioned published query selects only published records", () => {
  assert.equal(shouldNormalizeVersionDocument({ _status: "published" }, { hasDrafts: true, draft: false }), true);
  assert.equal(shouldNormalizeVersionDocument({}, { hasDrafts: true, draft: false }), false);
});

test("non-versioned collections remain eligible without a publication status", () => {
  assert.equal(shouldNormalizeVersionDocument({}, { hasDrafts: false, draft: false }), true);
});
