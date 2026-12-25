/** Additional synthetic calendar count records ONLY after the six-poster agenda proof. */
import assert from "node:assert/strict";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
const e=process.env,expected=e.EVENT_POSTER_FIXTURE_DB;
assert.match(expected||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);assert.equal(e.EVENT_POSTER_ALLOW_FIXTURE,expected);assert.equal(e.EVENT_AGENDA_ALLOW_COUNTS,expected);
assert.match(e.EVENT_POSTER_FIXTURE_ROLE||"",/^phase15_builder_/);
assert(!e.RESEND_API_KEY&&!e.SMTP_HOST&&!e.REVALIDATE_SECRET&&!e.OWNER_PUSH_DELIVERY_ENABLED);
assertDisposableDatabaseUrl(e.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(e.DATABASE_URL);
assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,e.EVENT_POSTER_FIXTURE_ROLE);assert(!h.isSuperuser);
const p=await getPayload({config});
try {
 const existing=await p.count({collection:"events",overrideAccess:true});
 assert.equal(existing.totalDocs,6,"Run base six-poster fixture first, then counts once");
 for(const [day,n] of [[2,2],[3,12]])for(let i=0;i<n;i++){
  await p.create({collection:"events",overrideAccess:true,data:{title:"Calendar QA count "+day+"-"+(i+1),slug:"calendar-qa-count-"+day+"-"+(i+1),status:"published",category:"culture",startDate:"2027-02-0"+day+"T04:00:00Z",venue:"Synthetic hall",description:"Synthetic fixture only."}});
 }
 for(const status of ["draft","hidden"])await p.create({collection:"events",overrideAccess:true,data:{title:"Calendar QA excluded "+status,slug:"calendar-qa-count-excluded-"+status,status,category:"culture",startDate:"2027-02-03T04:00:00Z",venue:"Synthetic hall",description:"Synthetic fixture only."}});
 const {getMonthCalendarEvents}=await import("../lib/events/calendar-server.ts");
 const data=await getMonthCalendarEvents("2027-02");
 assert.equal(data.state,"ready");assert.equal(data.events.length,14);
 console.log("EVENT_AGENDA_COUNTS_FIXTURE_PASS",JSON.stringify({database:expected,synthetic:true,counts:[2,12],excluded:2,noDelivery:true}));
}finally{await p.destroy();}
