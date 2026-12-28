import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const panel = readFileSync("payload/components/RouteGeometryPanel.tsx", "utf8");
const api = readFileSync("app/api/admin/routes/[routeId]/geometry/route.ts", "utf8");
const auth = readFileSync("lib/admin/verify-payload-auth.ts", "utf8");

test("advanced geometry success includes the contract required by the UI and keeps existing role gate", () => {
  const get = api.slice(api.indexOf("export async function GET("));
  assert.match(get, /const auth = await requireAdminUser\(\);\s*if \(!auth.user\) return auth.unauthorizedResponse;/);
  assert.match(get, /return Response.json\(\{\s*ok: true,\s*\.\.\.publicPayload/);
  assert.match(get, /routerConfigured: Boolean\(/);
  assert.match(auth, /role !== "admin" && role !== "developer"/);
  assert.match(auth, /status: 401/);
  assert.match(panel, /const canAct = Boolean\(id && loadedId === String\(id\) && state\?\.ok === true && !loading\)/);
  assert.match(panel, /if \(loadedId !== String\(id\) \|\| state\?\.ok !== true\) \{[\s\S]*?role="alert"[\s\S]*?return|if \(loadedId !== String\(id\) \|\| state\?\.ok !== true\) \{[\s\S]*?role="alert"[\s\S]*?const publicGeo/);
  assert.match(panel, /if \(!id \|\| !canAct \|\| request.current\) return;/);
  assert.match(panel, /disabled=\{!canAct\}[\s\S]*?value=\{geoJsonText\}/);
});

test("geometry request lifecycle clears stale state, aborts old requests and preserves permission boundary", () => {
  assert.match(panel, /const loadState = useCallback\(async \(\) => \{[\s\S]*?request.current\?\.abort\(\);[\s\S]*?setLoadedId\(null\);\s*setState\(null\);\s*setGeoJsonText\(""\)/);
  assert.equal((panel.match(/signal: controller.signal/g) ?? []).length, 2);
  assert.equal((panel.match(/controller.signal.aborted \|\| request.current !== controller/g) ?? []).length, 4);
  assert.match(panel, /return \(\) => \{\s*window.clearTimeout\(timer\);\s*request.current\?\.abort\(\)/);
  assert.match(panel, /res.status === 401 \|\| res.status === 403[\s\S]*?setState\(null\); setLoadedId\(null\)/);
  assert.match(panel, /if \(request.current === controller && !controller.signal.aborted\) \{\s*request.current = null;\s*setLoading\(false\)/);
});