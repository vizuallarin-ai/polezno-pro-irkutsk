import test from "node:test";
import assert from "node:assert/strict";
import type {PayloadRequest} from "payload";
import {revokePilotOwnerPush} from "../payload/hooks/owner-push-revoke";
test("native pilot revocation uses only active Payload transaction and no other staff or disabled push",async()=>{
 const keys=["OWNER_PUSH_OWNER_ID","OWNER_PUSH_ENABLED","OWNER_PUSH_VAPID_PUBLIC_KEY","OWNER_PUSH_VAPID_PRIVATE_KEY","OWNER_PUSH_VAPID_SUBJECT"] as const;
 const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 let calls=0;
 const req={transactionID:"fixture",payload:{db:{sessions:{fixture:{db:{execute:async()=>{calls++}}}}}}} as unknown as PayloadRequest;
 try{
  for(const key of keys)delete process.env[key];
  await revokePilotOwnerPush(req,123);assert.equal(calls,0);
  process.env.OWNER_PUSH_OWNER_ID="123";await revokePilotOwnerPush(req,123);assert.equal(calls,0);
  process.env.OWNER_PUSH_ENABLED="true";process.env.OWNER_PUSH_VAPID_PUBLIC_KEY=Buffer.concat([Buffer.from([4]),Buffer.alloc(64,5)]).toString("base64url");process.env.OWNER_PUSH_VAPID_PRIVATE_KEY=Buffer.alloc(32,7).toString("base64url");process.env.OWNER_PUSH_VAPID_SUBJECT="mailto:synthetic@example.invalid";
  await revokePilotOwnerPush(req,124);assert.equal(calls,0);
  await revokePilotOwnerPush(req,123);assert.equal(calls,2);
  await assert.rejects(()=>revokePilotOwnerPush({transactionID:null,payload:{db:{}}} as unknown as PayloadRequest,123),/Owner push revocation unavailable/);
 }finally{for(const key of keys){if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key];}}
});
