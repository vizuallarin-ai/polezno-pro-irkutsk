import test from "node:test";
import assert from "node:assert/strict";
import {exitOwnerSession} from "../lib/owner-session-exit";
test("hung browser cleanup cannot block native logout; session denial is verified",async()=>{
 const calls:string[]=[];const never=()=>new Promise(()=>{});
 await exitOwnerSession({clear:never,revoke:never,cleanupMs:1,requestMs:100,
 request:async(url,init)=>{calls.push(String(url)+":"+init?.method);assert.equal(init?.credentials,"same-origin");assert.equal(init?.cache,"no-store");return new Response(null,{status:String(url).includes("logout")?200:403})}});
 assert.deepEqual(calls,["/api/users/logout:POST","/api/admin/owner-inbox?countOnly=1:GET"]);
});
test("logout success is not claimed when the authenticated endpoint still responds",async()=>{
 await assert.rejects(()=>exitOwnerSession({clear:async()=>{},revoke:async()=>{throw Error()},request:async()=>new Response(null,{status:200})}),/session still active/);
});
test("already expired server session can be safely confirmed",async()=>{
 await exitOwnerSession({clear:async()=>{},revoke:async()=>{},request:async(url)=>new Response(null,{status:String(url).includes("logout")?400:401})});
});
