import assert from "node:assert/strict";
import pg from "pg";
// Existing disposable QA DB only. Explicit exact database name is mandatory.
const expected=process.env.EVENT_CALENDAR_QA_DB,url=new URL(process.env.DATABASE_URL);
assert(/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/.test(expected||""));assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+expected);
assert(!process.env.RESEND_API_KEY&&!process.env.SMTP_HOST&&!process.env.OWNER_PUSH_DELIVERY_ENABLED);
const c=new pg.Client({connectionString:url.href});await c.connect();
const {rows}=await c.query("SELECT current_database() name,(SELECT count(*)::int FROM events) n");assert.equal(rows[0].name,expected);assert.equal(rows[0].n,0);await c.end();
const {getPayload}=await import("payload");const {default:config}=await import("../payload.config.ts");const p=await getPayload({config});
for(const entry of [
 {title:"Calendar QA First night",slug:"calendar-qa-first-night",startDate:"2026-12-31T16:30:00Z",price:"350 ₽",status:"published"},
 {title:"Calendar QA Crossing",slug:"calendar-qa-crossing",startDate:"2026-12-31T14:30:00Z",endDate:"2027-01-01T16:00:00Z",status:"published"},
 {title:"Calendar QA Night program",slug:"calendar-qa-night-program",startDate:"2027-01-01T15:30:00Z",endDate:"2027-01-01T17:00:00Z",status:"published"},
 {title:"Calendar QA Draft",slug:"calendar-qa-draft",startDate:"2026-12-31T17:00:00Z",status:"draft"},
 {title:"Calendar QA Hidden",slug:"calendar-qa-hidden",startDate:"2026-12-31T18:00:00Z",status:"hidden"},
 {title:"Calendar QA Demo",slug:"demo-calendar-qa",startDate:"2026-12-31T19:00:00Z",status:"published"},
 {title:"Calendar QA February",slug:"calendar-qa-february",startDate:"2027-01-31T16:00:00Z",status:"published"},
])await p.create({collection:"events",overrideAccess:true,data:{venue:"Calendar QA hall",category:"culture",description:"Calendar QA local synthetic fixture.",...entry}});
const {getMonthCalendarEvents}=await import("../lib/events/calendar-server.ts");
const jan=await getMonthCalendarEvents("2027-01");
assert.equal(jan.state,"ready");assert.deepEqual(jan.events.map(e=>e.slug).sort(),["calendar-qa-crossing","calendar-qa-first-night","calendar-qa-night-program"]);
const feb=await getMonthCalendarEvents("2027-02");assert.deepEqual(feb.events.map(e=>e.slug),["calendar-qa-february"]);
const march=await getMonthCalendarEvents("2027-03");assert.equal(march.state,"ready");assert.equal(march.events.length,0);
console.log("EVENT_CALENDAR_LOADER_PASS: real Payload published-only month overlap, demo/draft/hidden excluded, next-month midnight boundary, empty month; synthetic isolated DB");
process.exit();

