import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eventEditorialTitle,eventListSummary } from "../lib/events/editorial";
import { eventDateTimeLabel } from "../lib/events/registration";
import { projectCalendarEvent } from "../lib/events/calendar";
const data=JSON.parse(readFileSync(new URL("../docs/owner-content/january-2027-events.json",import.meta.url),"utf8"));
test("six confirmed January event identities, date, price, venue and registration fields",()=>{
 const rows=data.events;assert.equal(rows.length,6);assert.equal(new Set(rows.map(x=>x.slug)).size,6);assert.equal(new Set(rows.map(x=>x.sha256)).size,6);
 assert.deepEqual(rows.map(x=>x.price),["2500 руб/чел","1200 руб/чел","1200 руб/чел","2200 руб/чел","1200 руб/чел","2500 руб/чел"]);
 for(const x of rows){
  assert(x.hasApplicationForm);assert.equal(x.ticketUrl,null);assert.equal(x.width,1080);assert.equal(x.height,1920);assert.match(x.sha256,/^[a-f0-9]{64}$/);assert(x.description.includes("Запись обязательна!"));
  assert(!x.description.includes("+79041304802"));
  const event=projectCalendarEvent({...x,id:1,status:"published"});assert(event);assert.match(eventDateTimeLabel(event),/января/);
 }
 for(const i of [1,2,4]){assert.equal(Date.parse(rows[i].endDate)-Date.parse(rows[i].startDate),3600000); assert(rows[i].description.includes("20-30 минут"))}
 assert.equal(rows[0].address,null);assert.equal(rows[5].address,null);assert(rows[5].description.includes("правда ли, что Колчак основал ИГУ"));
});
test("editorial presentation keeps exact native title and full description accessible; list excerpt bounded",()=>{
 const x=data.events[1],d=eventEditorialTitle(x.title);
 assert.deepEqual(d,{series:"Нескучный лекторий",theme:"Новый год и Рождество по-иркутски"});
 assert.deepEqual(eventEditorialTitle("Other: title"),{series:null,theme:"Other: title"});
 assert(eventListSummary(x.description).length<=216);assert(x.description.length>eventListSummary(x.description).length);
 assert.equal(eventListSummary("Премьера!\n\nЧто делаем: чай и история."),"чай и история.");
});
