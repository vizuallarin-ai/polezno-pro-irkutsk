import { test } from "node:test";
import assert from "node:assert/strict";
import { PILOT_MAP_PATH, publicMapKey } from "../lib/public-map-config";
import { DEFAULT_SITE_HOST } from "../lib/site-url";

const key = "00000000-0000-0000-0000-000000000000";
const site = "https://" + DEFAULT_SITE_HOST;
function request(referer: string, fetchSite = "same-origin", origin = site) {
  return new Request(origin + "/api/public/map-config", { headers: { referer, "sec-fetch-site": fetchSite } });
}
test("public browser key is runtime-only and scoped to exact pilot", () => {
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH), key), key);
  assert.equal(publicMapKey(request("http://localhost:3227" + PILOT_MAP_PATH, "same-origin", "http://localhost:3227"), key), key);
  for (const url of [site + "/admin", site + "/passport", site + PILOT_MAP_PATH + "/extra", "https://evil.invalid" + PILOT_MAP_PATH, "https://" + DEFAULT_SITE_HOST + ".evil.invalid" + PILOT_MAP_PATH])
    assert.equal(publicMapKey(request(url), key), null);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH, "cross-site"), key), null);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH), undefined), null);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH), "not-a-key"), null);
  assert.equal(publicMapKey(request("http://localhost:1234" + PILOT_MAP_PATH, "same-origin", "http://localhost:3227"), key), null);
});