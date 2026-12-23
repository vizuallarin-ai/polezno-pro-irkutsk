import test from "node:test";
import assert from "node:assert/strict";
import { campaignForVisit, fromCampaignUrl } from "../lib/lead-campaign";
import { buildTrackingFields, buildUnifiedLeadData } from "../lib/leads-api-helpers";
import { compactLeadSchema } from "../lib/leads-schema";
const marked = "https://local.test/map?utm_source=vk&utm_medium=social&utm_campaign=winter-walks&utm_content=post&utm_term=PRIVATE";
function memory() {
  const values = new Map<string,string>();
  return { getItem:(k:string)=>values.get(k) ?? null, setItem:(k:string,v:string)=>{values.set(k,v);}, removeItem:(k:string)=>{values.delete(k);} };
}
const labels={utmSource:"vk",utmMedium:"social",utmCampaign:"winter-walks",utmContent:"post"};
test("approved visit carries coarse UTM across a page transition, then expires or can be revoked", () => {
  const store=memory();
  assert.deepEqual(campaignForVisit(store,false,marked,0),{});
  assert.deepEqual(campaignForVisit(store,true,marked,100),labels);
  assert.deepEqual(campaignForVisit(store,true,"https://local.test/contact",101),labels);
  assert.deepEqual(campaignForVisit(store,true,undefined,1800100),{});
  campaignForVisit(store,true,marked,3000000);
  assert.deepEqual(campaignForVisit(store,false,undefined,3000001),{});
  assert.deepEqual(campaignForVisit(store,true,undefined,3000002),{});
});
test("no term, arbitrary free text, click ids, duplicate source or unknown campaign may travel", () => {
  assert.deepEqual(fromCampaignUrl("https://local.test/?utm_source=vk&utm_source=telegram&utm_term=example&utm_campaign=example%40invalid.test&yclid=12345678"),{});
  const store=memory(); campaignForVisit(store,true,marked);
  assert.deepEqual(campaignForVisit(store,true,"https://local.test/?utm_source=not-permitted"),{});
  assert.deepEqual(campaignForVisit(store,true),{});
});
test("B2B server helper and parsed B2C model both require separate explicit attribution opt-in", () => {
  const ref = "https://local.test/contact?private=never#anchor";
  for (const agree of [true,false]) {
    const body={name:"QA",contact:"qa-local",...labels,utmTerm:"private",campaignConsent:agree,pageUrl:ref};
    const b2b=buildTrackingFields(body,ref);
    const b2c=buildUnifiedLeadData(compactLeadSchema.parse(body),"contacts",ref);
    for(const result of [b2c,b2b]) {
      assert.equal(result.utmSource,agree?"vk":undefined); assert.equal(result.utmTerm,undefined);
      assert.equal(result.pageUrl,"https://local.test/contact"); assert.equal(result.referrer,undefined);
    }
  }
});
