import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Payload admin explicitly uses a local default avatar rather than external email-derived avatars", () => {
  const config = readFileSync(new URL("../payload.config.ts", import.meta.url), "utf8");
  assert.match(config, /admin:\s*\{\s*user:\s*Users\.slug,\s*\/\/[^\n]*\n\s*avatar:\s*"default",/u);
});
