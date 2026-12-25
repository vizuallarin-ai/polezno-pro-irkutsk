import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eventEditorialTitle,eventListSummary,formatEventPrice } from "../lib/events/editorial";
import { eventDateTimeLabel } from "../lib/events/registration";
import { Events } from "../payload/collections/Events";
import { projectCalendarEvent } from "../lib/events/calendar";
const data=JSON.parse(readFileSync(new URL("../docs/owner-content/january-2027-events.json",import.meta.url),"utf8"));
test("six confirmed January event identities, date, price, venue and registration fields",()=>{
 const rows=data.events;assert.equal(rows.length,6);assert.equal(new Set(rows.map((x:{slug:string})=>x.slug)).size,6);assert.equal(new Set(rows.map((x:{sha256:string})=>x.sha256)).size,6);
 assert.deepEqual(rows.map((x:{price:string})=>x.price),["2500 руб/чел","1200 руб/чел","1200 руб/чел","2200 руб/чел","1200 руб/чел","2500 руб/чел"]);
 for(const x of rows){
  assert(x.hasApplicationForm);assert.equal(x.ticketUrl,null);assert.equal(x.width,1080);assert.equal(x.height,1920);assert.match(x.sha256,/^[a-f0-9]{64}$/);assert(x.fullDescription.includes("Запись обязательна!"));assert(x.showFullDescription);assert(x.subtitle);
  assert(!x.fullDescription.includes("+79041304802"));
  const event=projectCalendarEvent({...x,id:1,status:"published"});assert(event);assert.match(eventDateTimeLabel(event),/января/);
 }
 for(const i of [1,2,4]){assert.equal(Date.parse(rows[i].endDate)-Date.parse(rows[i].startDate),3600000); assert(rows[i].fullDescription.includes("20-30 минут"))}
 assert.equal(rows[0].address,null);assert.equal(rows[5].address,null);assert(rows[5].fullDescription.includes("правда ли, что Колчак основал ИГУ"));
});
test("editorial presentation keeps exact native title and full description accessible; list excerpt bounded",()=>{
 const x=data.events[1],d=eventEditorialTitle(x.title,x.subtitle);
 assert.deepEqual(d,{series:"Нескучный лекторий",theme:"Новый год и Рождество по-иркутски"});
 assert.deepEqual(eventEditorialTitle("Other: title"),{series:null,theme:"Other: title"});
 assert(eventListSummary(x.description).length<=216);assert(x.fullDescription.length>eventListSummary(x.description).length);
 assert.equal(eventListSummary("Премьера!\n\nЧто делаем: чай и история."),"чай и история.");
});

test("native optional subtitle and explicit full-program visibility with no old public leak",()=>{
 const subtitle=Events.fields.find(f=>"name" in f && f.name==="subtitle");assert(subtitle && subtitle.type==="textarea");
 const flag=Events.fields.find(f=>"name" in f && f.name==="showFullDescription");assert(flag && flag.type==="checkbox");assert.equal(flag.defaultValue,false);
 const full=Events.fields.find(f=>"name" in f && f.name==="fullDescription");assert(full && full.type==="textarea" && full.access?.read);assert.notEqual(full.admin?.hidden,true);
 const can=(role:string|null,status:string,show?:boolean)=>full.access!.read!({req:{user:role?{role}:null},doc:{status,showFullDescription:show},siblingData:{}} as never);
 assert.equal(can(null,"published",false),false);assert.equal(can(null,"published",undefined),false);assert.equal(can(null,"published",true),true);
 assert.equal(can(null,"draft",true),false);assert.equal(can("coordinator","published",false),false);
 assert.equal(can("admin","draft",false),true);assert.equal(can("editor","published",false),true);assert.equal(can("developer","draft",undefined),true);
});
test("format only confirmed simple per-person ruble price, preserve other conditions",()=>{
 assert.equal(formatEventPrice("2500 руб/чел").replace(/\s+/gu," "),"2 500 ₽ / чел.");
 assert.equal(formatEventPrice("1200 руб/чел").replace(/\s+/gu," "),"1 200 ₽ / чел.");
 assert.equal(formatEventPrice("Бесплатно"),"Бесплатно");assert.equal(formatEventPrice("от 1200 руб/чел"),"от 1200 руб/чел");assert.equal(formatEventPrice("2500"),"2500");assert.equal(formatEventPrice(null),"");
});
