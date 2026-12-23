import test from "node:test";
import assert from "node:assert/strict";
import type { Payload } from "payload";
import { fetchOwnerDashboard } from "../payload/dashboard/fetch-owner-dashboard";
function fixture(fail: string[], calls: string[]) {
  return {
    count: async ({collection}: {collection:string}) => { calls.push(collection); return {totalDocs:7}; },
    find: async ({collection}: {collection:string}) => { calls.push(collection); if(fail.includes(collection)) throw Error("synthetic unavailable"); return {docs:[], totalDocs:0}; },
    findGlobal: async () => { if(fail.includes("settings")) throw Error("synthetic unavailable"); return {contact:{phone:"LOCAL-QA"}}; },
  } as unknown as Payload;
}
test("a failed excursion read is unknown, not a create recommendation; other shelves remain verified", async () => {
  const d=await fetchOwnerDashboard(fixture(["excursions"],[]));
  const e=d.readiness.criteria.find(c=>c.id==="excursion");
  assert.equal(e?.state,"unknown"); assert.equal(e?.cta,"Повторить проверку");
  assert.equal(d.attention.some(a=>a.id==="readiness-excursion"),false);
  assert.equal(d.readiness.criteria.find(c=>c.id==="contacts")?.state,"ok");
  assert.equal(d.readiness.criteria.find(c=>c.id==="route")?.state,"fail");
  assert.equal(d.shelves.excursions.published,7);
});
test("CRM outage is distinct from verified zero; content editor never queries leads", async () => {
  const a=await fetchOwnerDashboard(fixture(["leads","settings"],[])); assert.ok(a.unavailable.includes("activeLeadDocs"));
  assert.equal(a.readiness.criteria.find(c=>c.id==="contacts")?.state,"unknown");
  const calls:string[]=[]; const b=await fetchOwnerDashboard(fixture(["leads"],calls),{includeLeads:false});
  assert.equal(calls.includes("leads"),false); assert.equal(b.includeLeads,false);
  assert.ok(!b.unavailable.includes("activeLeadDocs"));
});
