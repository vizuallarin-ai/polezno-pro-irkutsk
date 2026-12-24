import assert from "node:assert/strict";
import { test } from "node:test";
import { publishOwnerBadge,ownerBadgeDeviceDisabled } from "../lib/owner-inbox-badge";
test("owner badge requires private standalone app and supported API", async () => {
  const calls: unknown[] = [];
  const nav = {setAppBadge: async (count?: number) => { calls.push(count); }, clearAppBadge: async () => { calls.push("clear"); }};
  assert.equal(await publishOwnerBadge(nav, 4, false), false);
  assert.deepEqual(calls, []);
  assert.equal(await publishOwnerBadge({}, 4, true), false);
  assert.equal(await publishOwnerBadge(nav, 4, true), true);
  await publishOwnerBadge(nav, 0, true);
  await publishOwnerBadge(nav, null, true);
  await publishOwnerBadge(nav, -1, true);
  assert.deepEqual(calls, [4, "clear", "clear", "clear"]);
});
test("badging rejection does not replace accessible in-app fallback", async () => {
  const nav = { setAppBadge: async () => { throw Error("not permitted"); }, clearAppBadge: async () => {} };
  assert.equal(await publishOwnerBadge(nav, 1, true), false);
});
test("explicit clear waits for older async set and supports clear-only implementations",async()=>{
 const order:string[]=[];
 let finish!:()=>void;
 const nav={
   setAppBadge:async()=>{order.push("set-start");await new Promise<void>(resolve=>{finish=resolve;});order.push("set-end");},
   clearAppBadge:async()=>{order.push("clear");}
 };
 const pending=publishOwnerBadge(nav,5,true);
 await new Promise(resolve=>setTimeout(resolve,0));
 const logout=publishOwnerBadge(nav,null,true);
 finish();await Promise.all([pending,logout]);
 assert.deepEqual(order,["set-start","set-end","clear"]);
 assert.equal(await publishOwnerBadge({clearAppBadge:async()=>{order.push("clear-only");}},null,true),true);
 assert.equal(order.at(-1),"clear-only");
});
test("only explicit device preference suppresses badge; inaccessible storage is conservative",()=>{
 assert.equal(ownerBadgeDeviceDisabled({getItem:()=>null}),false);
 assert.equal(ownerBadgeDeviceDisabled({getItem:()=>"1"}),true);
 assert.equal(ownerBadgeDeviceDisabled({getItem:()=>{throw Error("blocked");}}),true);
});