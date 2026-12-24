import assert from "node:assert/strict";
import { test } from "node:test";
import { publishOwnerBadge } from "../lib/owner-inbox-badge";
test("owner badge requires private standalone app and supported API", async () => {
  const calls: unknown[] = [];
  const nav = {setAppBadge: async (count?: number) => { calls.push(count); }, clearAppBadge: async () => { calls.push("clear"); }};
  assert.equal(await publishOwnerBadge(nav, 4, false), false);
  assert.deepEqual(calls, []);
  assert.equal(await publishOwnerBadge({}, 4, true), false);
  assert.equal(await publishOwnerBadge(nav, 4, true), true);
  await publishOwnerBadge(nav, 0, true);
  await publishOwnerBadge(nav, null, true);
  await publishOwnerBadge(nav, -1, true);
  assert.deepEqual(calls, [4, "clear", "clear", "clear"]);
});
test("badging rejection does not replace accessible in-app fallback", async () => {
  const nav = { setAppBadge: async () => { throw Error("not permitted"); }, clearAppBadge: async () => {} };
  assert.equal(await publishOwnerBadge(nav, 1, true), false);
});
