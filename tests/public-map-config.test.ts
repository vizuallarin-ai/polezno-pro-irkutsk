import { test } from "node:test";
import assert from "node:assert/strict";
import { PILOT_MAP_PATH, publicMapKey } from "../lib/public-map-config";
import { DEFAULT_SITE_HOST } from "../lib/site-url";

const key = "00000000-0000-0000-0000-000000000000";
const site = "https://" + DEFAULT_SITE_HOST;
const internal = "http://localhost:3001";
function request(referer: string | null, fetchSite = "same-origin", origin = site, extra:Record<string,string>={}) {
  return new Request(origin + "/api/public/map-config", { headers: { ...(referer?{referer}:{}), "sec-fetch-site": fetchSite,...extra } });
}
test("public browser key is runtime-only and scoped to exact pilot", () => {
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH), key), key);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH+"?filter=self-guided"), key), key);
  assert.equal(publicMapKey(request("http://localhost:3227" + PILOT_MAP_PATH, "same-origin", "http://localhost:3227"), key), key);
  assert.equal(publicMapKey(request("http://localhost:3227" + PILOT_MAP_PATH, "same-origin", "http://localhost:3227",{host:"localhost:3227"}), key), key);
  for (const url of [site + "/admin", site + "/passport", site + PILOT_MAP_PATH + "/extra", "https://evil.invalid" + PILOT_MAP_PATH, "https://" + DEFAULT_SITE_HOST + ".evil.invalid" + PILOT_MAP_PATH, site+":443"+PILOT_MAP_PATH,site+":444"+PILOT_MAP_PATH,site+"/foo/.."+PILOT_MAP_PATH,site+PILOT_MAP_PATH+"#x","https://user@"+DEFAULT_SITE_HOST+PILOT_MAP_PATH])
    assert.equal(publicMapKey(request(url), key), null);
  assert.equal(publicMapKey(request(null), key), null);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH, "cross-site"), key), null);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH), undefined), null);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH), "not-a-key"), null);
  assert.equal(publicMapKey(request(site + PILOT_MAP_PATH), "-".repeat(36)), null);
  assert.equal(publicMapKey(request("http://localhost:1234" + PILOT_MAP_PATH, "same-origin", "http://localhost:3227"), key), null);
  assert.equal(publicMapKey(request("http://localhost:3227" + PILOT_MAP_PATH, "same-origin", "http://localhost:3227",{host:DEFAULT_SITE_HOST}), key), null);
});
test("canonical HTTPS through exact nginx internal listener only with canonical Host",()=>{
 const canonical=site+PILOT_MAP_PATH;
 const host={host:DEFAULT_SITE_HOST};
 const proxy={...host,"x-forwarded-host":DEFAULT_SITE_HOST,"x-forwarded-proto":"https"};
 assert.equal(publicMapKey(request(canonical,"same-origin",internal,host),key),key);
 assert.equal(publicMapKey(request(canonical,"same-origin",internal,proxy),key),key);
 assert.equal(publicMapKey(request(canonical,"same-origin",site,proxy),key),key);
 assert.equal(publicMapKey(request(canonical,"same-origin","https://localhost:3001",proxy),key),key);
 for(const [target,headers] of [
   [internal,{}],[internal,{"x-forwarded-host":DEFAULT_SITE_HOST,"x-forwarded-proto":"https"}],
   [internal,{host:"localhost:3001"}],[internal,{host:"evil.invalid"}],
   [internal,{...host,"x-forwarded-host":"evil.invalid"}],[internal,{...host,"x-forwarded-proto":"http"}],
   [internal,{host:DEFAULT_SITE_HOST+":443"}],[site,{host:"evil.invalid"}],
   ["http://127.0.0.1:3001",proxy],["http://localhost:3002",proxy],["https://localhost:3001",host],["https://localhost:3001",{...host,"x-forwarded-proto":"http"}],["https://localhost:3001",{"x-forwarded-host":DEFAULT_SITE_HOST,"x-forwarded-proto":"https"}],["https://localhost:3002",proxy],["https://evil.invalid",proxy]
 ] as [string,Record<string,string>][]){
   assert.equal(publicMapKey(request(canonical,"same-origin",target,headers),key),null,target+JSON.stringify(headers));
 }
 assert.equal(publicMapKey(request("http://localhost:3001"+PILOT_MAP_PATH,"same-origin",internal,proxy),key),null);
 assert.equal(publicMapKey(new Request(site+"/other",{headers:{referer:canonical,"sec-fetch-site":"same-origin"}}),key),null);
});