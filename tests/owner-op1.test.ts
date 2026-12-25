import test from "node:test";
import assert from "node:assert/strict";
import { ownerLeadBucket, ownerLeadHref, ownerTodayCounts, ownerContextMatches } from "../lib/leads/owner-today.ts";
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
test("owner context header narrows authenticated CRM access and denies owner switch",()=>{
 assert.equal(ownerContextMatches(null,"coordinator",3),true);
 assert.equal(ownerContextMatches("3","admin",3),true);
 assert.equal(ownerContextMatches("3","admin",4),false);
 assert.equal(ownerContextMatches("3","coordinator",3),false);
 assert.equal(ownerContextMatches("03","admin",3),false);
});
