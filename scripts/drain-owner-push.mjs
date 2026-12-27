#!/usr/bin/env node
import pg from "pg";
import os from "node:os";
import * as webPush from "web-push";
import { ownerPushConfig } from "../lib/owner-push-config.mjs";
import { drainOwnerPush } from "../lib/owner-push-delivery.mjs";
const expected=process.argv.find(arg=>arg.startsWith("--expected-database="))?.split("=")[1];
const cfg=ownerPushConfig();
// Worker intentionally not wired to live timer/cron. No network unless both gates explicitly enabled.
if(!cfg||process.env.OWNER_PUSH_DELIVERY_ENABLED!=="true"||!process.argv.includes("--execute")){
 console.log("OWNER_PUSH_DELIVERY_DISABLED"); process.exit(0);
}
const url=new URL(process.env.DATABASE_URL);
if(!expected||url.pathname!=="/"+expected||!["127.0.0.1","localhost"].includes(url.hostname)) throw Error("Exact local database target required");
if(expected==="polezno_production"&&(os.hostname()!=="cv8301755.novalocal"||!process.argv.includes("--allow-production")))throw Error("Production delivery guard");
const db=new pg.Client({connectionString:url.href,connectionTimeoutMillis:3000});
await db.connect();
try{
 const identity=await db.query("SELECT current_database() AS name");if(identity.rows[0]?.name!==expected)throw Error("Wrong database");
 const {ownerId,...vapidDetails}=cfg;
 const result=await drainOwnerPush(db,(sub,payload,opts)=>webPush.sendNotification(sub,payload,{...opts,vapidDetails}),{allowedOwnerIds:[ownerId]});
 console.log("OWNER_PUSH_DRAIN_COUNT",result.processed);
}finally{await db.end();}
