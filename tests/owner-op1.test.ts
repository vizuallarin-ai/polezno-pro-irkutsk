import test from "node:test";
import assert from "node:assert/strict";
import { ownerLeadBucket, ownerLeadHref, ownerTodayCounts, ownerContextMatches, ownerLeadId, ownerInboxLeadHref, ownerLeadFromLocation } from "../lib/leads/owner-today";
test("owner summary uses actual zero and separate overlapping status + follow-up counts",()=>{
 const payload={role:"admin",totals:{all:5,new:3,today:2,overdue:1,unscheduled:2}};
 assert.deepEqual(ownerTodayCounts(payload),{new:3,today:2,overdue:1,unscheduled:2});
 assert.deepEqual(ownerTodayCounts({role:"admin",totals:{all:0,new:0,today:0,overdue:0,unscheduled:0}}),{new:0,today:0,overdue:0,unscheduled:0});
 assert.equal(ownerTodayCounts({role:"admin",totals:{all:5,new:3,today:4,overdue:2,unscheduled:0}}),null);
 assert.equal(ownerTodayCounts({role:"admin",totals:{all:5,new:3,today:2,overdue:null,unscheduled:0}}),null);
 assert.equal(ownerTodayCounts({...payload,role:"coordinator"}),null);
 assert.equal(ownerTodayCounts(null),null);
});
test("lead panel only selects known buckets; no names or lead identifiers in navigation",()=>{
 assert.equal(ownerLeadBucket(["new","today"]),"all");
 assert.equal(ownerLeadBucket("unknown"),"all");
 assert.equal(ownerLeadBucket("overdue"),"overdue");
 assert.equal(ownerLeadHref("overdue"),"/owner-control/inbox?view=leads&bucket=overdue");
});
test("owner notification deep link accepts only canonical positive native int4 IDs",()=>{
 assert.equal(ownerLeadId("1"),1);
 assert.equal(ownerLeadId("2147483647"),2147483647);
 for(const invalid of [undefined,null,1,["1"],["1","2"],"","0","01","-1","+1","1.0","1e3"," 1","1 ","1\n","2147483648","9007199254740991","9007199254740992","1&view=today","１"]) assert.equal(ownerLeadId(invalid),undefined);
 assert.equal(ownerInboxLeadHref(1),"/owner-control/inbox?view=leads&leadId=1");
 for(const invalid of [undefined,null,"1",-1,0,1.1,2147483648,Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER+1])assert.equal(ownerInboxLeadHref(invalid),ownerLeadHref());
});
test("current browser location, not stale server props, authorizes auto-opening",()=>{
 const from=(suffix:string)=>ownerLeadFromLocation(new URL("https://synthetic.invalid"+suffix));
 assert.equal(from("/owner-control/inbox?view=leads&leadId=17"),17);
 for(const suffix of ["/owner-control/inbox?view=leads","/owner-control/inbox?view=leads&leadId=17&leadId=18","/owner-control/inbox?view=leads&view=leads&leadId=17","/owner-control/inbox?view=today&leadId=17","/admin?view=leads&leadId=17","/owner-control/inbox?view=leads&leadId=2147483648"]) assert.equal(from(suffix),undefined,suffix);
});
test("private inbox routes to the operating workspace while native admin links remain intact",async()=>{
 const {readFileSync}=await import("node:fs");
 const inbox=readFileSync(new URL("../payload/components/OwnerInbox.tsx",import.meta.url),"utf8");
 const shell=readFileSync(new URL("../app/(owner-control)/owner-control/inbox/page.tsx",import.meta.url),"utf8");
 const workspace=readFileSync(new URL("../payload/components/CoordinatorWorkspace.tsx",import.meta.url),"utf8");
 assert.match(inbox,/href=\{ownerInboxLeadHref\(event.leadId\)\}/);
 assert.match(inbox,/<a href=\{event.href\}>/);
 assert.match(shell,/initialLeadId = leads \? ownerLeadId\(params.leadId\) : undefined/);
 assert.match(shell,/roleOf\(user as UserWithRole\) !== "admin"/);
 assert.match(workspace,/ownerId===undefined\|\|!ownerVerified\|\|suspended.current\|\|deepLink.current===undefined/);
 assert.match(workspace,/void open\(deepLink.current,1,true\)/);
 assert.match(workspace,/if\(!fromDeepLink&&deepLink.current!==id\)clearDeepLink\(\)/);
 assert.match(shell,/key=\{Number\(user.id\)\+":"\+\(initialLeadId\?\?"queue"\)\}/);
 assert.match(workspace,/url.searchParams.delete\("leadId"\)/);
 assert.match(workspace,/window.history.replaceState\(null,"",next\)/);
 assert.match(workspace,/target\?\.isConnected\?target:queueHeading.current/);
});
test("owner context header narrows authenticated CRM access and denies owner switch",()=>{
 assert.equal(ownerContextMatches(null,"coordinator",3),true);
 assert.equal(ownerContextMatches("3","admin",3),true);
 assert.equal(ownerContextMatches("3","admin",4),false);
 assert.equal(ownerContextMatches("3","coordinator",3),false);
 assert.equal(ownerContextMatches("03","admin",3),false);
});

test("owner resume conceals stale data even when a receipt is pending; native scope unchanged", async()=>{
 const {readFileSync}=await import("node:fs");
 const s=readFileSync(new URL("../payload/components/CoordinatorWorkspace.tsx",import.meta.url),"utf8");
 assert.match(s,/if\(ownerId===undefined\|\|!mutationBlocked\)return/);
 assert.match(s,/const validate=\(\)=>\{if\(denied.current\)return;conceal\(\);if\(!document.hidden\)/);
 assert.match(s,/setAttribute\("data-owner-suspended","true"\)/);
 assert.match(s,/queueRequest.current\?\.abort\(\);detailRequest.current\?\.abort\(\)/);
 assert.match(s,/epoch!==contextEpoch.current/);
 assert.match(s,/disabled=\{busy\|\|!ownerVerified\} onClick=\{\(\)=>execute\(pending\)\}/);
 assert.match(s,/window.addEventListener\("pagehide",conceal\)/);
 const css=readFileSync(new URL("../payload/components/coordinator-workspace.module.css",import.meta.url),"utf8");
 assert.match(css,/data-owner-suspended="true"\] > :not\(\.contextNotice\) \{ display:none; \}/);
});

test("owner denial synchronously conceals and invalidates reads before setting terminal state",async()=>{
 const {readFileSync}=await import("node:fs");
 const s=readFileSync(new URL("../payload/components/CoordinatorWorkspace.tsx",import.meta.url),"utf8");
 assert.match(s,/\+\+contextEpoch.current;suspended.current=true;[\s\S]*setAttribute\("data-owner-suspended","true"\)[\s\S]*queueRequest.current\?\.abort\(\);detailRequest.current\?\.abort\(\);/);
 assert.match(s,/denied.current=true;conceal\(\);setPending\(null\);setStaleLead\(null\);setBusy\(false\);setOwnerAccessDenied\(true\)/);
 assert.match(s,/item\?\.lead\?\.id!==id\)throw Object.assign\(Error\("Context"\),\{status:403\}\)/);
 assert.match(s,/if\(ownerId!==undefined&&status===403\)\{denyOwner\(\);return;\}/);
 assert.match(s,/if\(ownerId!==undefined&&r.status===403\)\{denyOwner\(\);return;\}/);
 assert.match(s,/if\(denied.current\)return;conceal\(\)/);
});
