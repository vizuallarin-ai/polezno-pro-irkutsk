#!/usr/bin/env node
import pg from "pg";
import os from "node:os";
import * as webPush from "web-push";
import { ownerPushConfig } from "../lib/owner-push-config.mjs";
import { drainOwnerPush } from "../lib/owner-push-delivery.mjs";
async function main(){
 const expected=process.argv.find(arg=>arg.startsWith("--expected-database="))?.split("=")[1];
 const cfg=ownerPushConfig();
 if(!cfg||process.env.OWNER_PUSH_DELIVERY_ENABLED!=="true"||!process.argv.includes("--execute")){
  console.log("OWNER_PUSH_DELIVERY_DISABLED");return;
 }
 const url=new URL(process.env.DATABASE_URL);
 if(!expected||url.pathname!=="/"+expected||!["127.0.0.1","localhost"].includes(url.hostname)) throw Error();
 if(expected==="polezno_production"&&(os.hostname()!=="cv8301755.novalocal"||!process.argv.includes("--allow-production")))throw Error();
 const db=new pg.Client({connectionString:url.href,connectionTimeoutMillis:3000});
 try{
  await db.connect();
  const identity=await db.query("SELECT current_database() AS name");if(identity.rows[0]?.name!==expected)throw Error();
  const {ownerId,...vapidDetails}=cfg;
  const result=await drainOwnerPush(db,(sub,payload,opts)=>webPush.sendNotification(sub,payload,{...opts,vapidDetails}),{allowedOwnerIds:[ownerId]});
  console.log("OWNER_PUSH_DRAIN_COUNT",result.processed);
 }finally{await db.end().catch(()=>undefined);}
}
// No raw URLs, credentials, endpoint or provider exception in logs.
main().catch(()=>{console.error("OWNER_PUSH_DRAIN_FAILED");process.exitCode=1;});
