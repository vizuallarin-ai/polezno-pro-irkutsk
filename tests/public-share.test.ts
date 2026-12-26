import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SITE_URL } from "@/lib/site-url";
import { publicSharePayload, sharePublicTarget, type PublicShareTarget } from "@/lib/public-share";

const event: PublicShareTarget = {kind:"event",slug:"tea-ride",title:"Чайный трамвайчик",publicDate:"4 января 2027 · 19:30"};

test("public detail routes are first-party and contain no query, fragment or private plan fields", () => {
  for (const [kind,path] of [["event","events"],["route","map"],["excursion","excursions"],["place","places"]] as const) {
    const payload = publicSharePayload({...event,kind}, DEFAULT_SITE_URL);
    assert.deepEqual(payload, {title:event.title,...(kind==="event"?{text:event.publicDate}:{}),url:DEFAULT_SITE_URL+"/"+path+"/tea-ride"});
  }
  const supplied = {...event, id:"555", quantity:2, plan:"private", session:"test"};
  assert.deepEqual(publicSharePayload(supplied,DEFAULT_SITE_URL),{title:event.title,text:event.publicDate,url:DEFAULT_SITE_URL+"/events/tea-ride"});
});
test("reject unsafe slug, private kind, demo slug, preview origin and untrusted title", () => {
  for (const slug of ["/my","..","a/b","a?x","a#x","a%2fb","https://example.com","a\\b","a\n","demo-guide","","a".repeat(201)]) assert.equal(publicSharePayload({...event,slug},DEFAULT_SITE_URL),null);
  assert.equal(publicSharePayload({...event,kind:"private" as "event"},DEFAULT_SITE_URL),null);
  assert.equal(publicSharePayload({...event,title:"\u0001"},DEFAULT_SITE_URL),null);
  for (const origin of ["http://localhost:3000","https://preview.xn--e1aediabqeeaegncqpq.xn--p1ai","https://example.com",DEFAULT_SITE_URL+"/my"]) assert.equal(publicSharePayload(event,origin),null);
});
test("native share only, no copy on canceled share", async () => {
  let shared: unknown, copied = 0;
  assert.deepEqual(await sharePublicTarget(event,DEFAULT_SITE_URL,{share:async p=>{shared=p;},copy:async()=>{copied++;}}),{state:"shared"});
  assert.deepEqual(shared,publicSharePayload(event,DEFAULT_SITE_URL));
  assert.deepEqual(await sharePublicTarget(event,DEFAULT_SITE_URL,{share:async()=>{throw new DOMException("canceled","AbortError");},copy:async()=>{copied++;}}),{state:"canceled"});
  assert.equal(copied,0);
});
test("unsupported and rejected chooser use canonical link fallback", async () => {
  let copied = "";
  assert.deepEqual(await sharePublicTarget(event,DEFAULT_SITE_URL,{canShare:()=>false,share:async()=>{assert.fail("should not share");},copy:async url=>{copied=url;}}),{state:"copied"});
  assert.equal(copied,DEFAULT_SITE_URL+"/events/tea-ride");
  assert.deepEqual(await sharePublicTarget(event,DEFAULT_SITE_URL,{share:async()=>{throw Error("denied");},copy:async()=>{throw Error("denied");}}),{state:"manual",url:copied});
  assert.deepEqual(await sharePublicTarget(event,DEFAULT_SITE_URL,{}),{state:"manual",url:copied});
});
test("unpublished preview/invalid share does not touch either capability", async () => {
  const fail=async()=>{assert.fail("no external effects");};
  assert.deepEqual(await sharePublicTarget(event,"http://localhost:3000",{share:fail,copy:fail}),{state:"unavailable"});
  assert.deepEqual(await sharePublicTarget({...event,slug:"../../owner-control"},DEFAULT_SITE_URL,{share:fail,copy:fail}),{state:"unavailable"});
});
test("same-title tram sessions retain distinct public URLs and dates", () => {
  const first = {...event, slug:"tea-ride-january-4", publicDate:"4 января 2027 г. 19:30"};
  const second = {...event, slug:"tea-ride-january-9", publicDate:"9 января 2027 г. 12:00"};
  const a=publicSharePayload(first,DEFAULT_SITE_URL), b=publicSharePayload(second,DEFAULT_SITE_URL);
  assert.ok(a && b); assert.equal(a.title,b.title); assert.notEqual(a.url,b.url); assert.notEqual(a.text,b.text);
  assert.equal(a.text,first.publicDate); assert.equal(b.text,second.publicDate);
});
