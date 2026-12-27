import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Today links to the existing role-aware Payload dashboard via the supported first nav slot", () => {
  const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
  const config = read("../payload.config.ts");
  const nav = read("../payload/components/AdminTodayNav.tsx");
  const map = read("../app/(payload)/admin/importMap.js");
  assert.match(config, /beforeNavLinks:\s*\["\.\/payload\/components\/AdminTodayNav#default"\]/u);
  assert.match(config, /dashboard:\s*\{\s*Component:\s*"\.\/payload\/components\/OwnerDashboardView#default"/u);
  assert.match(nav, /const href = config\.routes\.admin;/u);
  assert.match(nav, /if \(!roleOf\(user\)\) return null;/u);
  assert.match(nav, /aria-current=\{active \? "page" : undefined\}/u);
  assert.equal((map.match(/"\.\/payload\/components\/AdminTodayNav#default"/gu) ?? []).length, 1);
});
