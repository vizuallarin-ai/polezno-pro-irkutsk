/** One synthetic pre-MIG17 fixture proves first migration leaves pre-existing content intact. */
import assert from "node:assert/strict";
import pg from "pg";
const dbName=process.env.TASK_QA_DB,url=new URL(process.env.DATABASE_URL||"");
assert.match(dbName||"",/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/"+dbName);assert.match(url.username,/^phase15_builder_/);
assert(!process.env.RESEND_API_KEY&&!process.env.SMTP_HOST&&!process.env.OWNER_PUSH_DELIVERY_ENABLED);
globalThis.fetch=async()=>{throw Error("External fetch prohibited for synthetic baseline");};
const db=new pg.Client({connectionString:url.href});await db.connect();
try{const r=(await db.query("SELECT current_database() name,(SELECT count(*)::int FROM events) n,to_regclass('public.editor_tasks') tasks")).rows[0];assert.equal(r.name,dbName);assert.equal(r.n,0);assert.equal(r.tasks,null);}finally{await db.end();}
const {getPayload}=await import("payload");const {default:config}=await import("../payload.config.ts");const p=await getPayload({config});
const event=await p.create({collection:"events",overrideAccess:true,data:{title:"Task QA pre-existing event",slug:"task-qa-preexisting",status:"published",category:"culture",venue:"Synthetic venue",startDate:"2027-02-01T04:00:00Z",price:"300",description:"Synthetic pre-existing migration fixture"}});
console.log("EDITOR_TASK_PREEXISTING_SEED_PASS",event.id);
process.exit();
