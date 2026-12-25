import assert from "node:assert/strict";
import test from "node:test";
import React,{createElement} from "react";
import "./register-css-module-stub.mjs";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import type {Payload} from "payload";
import {freshEvent,freshArticle} from "../lib/home-freshness/policy";
import {parseUpdatesFilter,projectUpdate,type UpdateCandidate} from "../lib/home-freshness/feed-policy";
import {readEventRegistration} from "../lib/events/registration-server";
Object.assign(globalThis,{React});
const {EventCardActions}=await import("../components/events/event-card-actions");
const {EventRegistrationContext}=await import("../components/events/event-registration-context");
const {EditorialCardAction}=await import("../components/visual/editorial-card");
const {HomeFreshness,FreshnessCard}=await import("../components/home/home-freshness");
const now=new Date("2026-12-25T04:00:00Z");
const native={id:4,slug:"january-meet-first",title:"Чайная встреча",status:"published",startDate:"2027-01-04T02:00:00Z",endDate:"2027-01-04T03:30:00Z",venue:"Музей",address:"Улица 5",price:"750 ₽",description:"Что делаем: авторская прогулка.",hasApplicationForm:true};
type ActionProps={href:string;primary?:boolean;children:React.ReactNode};
function actions(href:string,registrationAvailable?:boolean){
 const el=EventCardActions({href,title:native.title,registrationAvailable});
 return React.Children.toArray(el.props.children).filter(React.isValidElement) as React.ReactElement<ActionProps>[];
}
test("one shared event action pair has primary native detail and secondary guarded registration",()=>{
 const links=actions("/events/"+native.slug,true);
 assert.equal(links.length,2);assert(links.every(x=>x.type===EditorialCardAction));
 assert.equal(links[0].props.href,"/events/january-meet-first");assert.equal(links[0].props.primary,true);assert.equal(links[0].props.children,"Подробнее");
 assert.equal(links[1].props.children,"Записаться");assert.notEqual(links[1].props.primary,true);
 const target=new URL(links[1].props.href,"http://localhost");
 assert.equal(target.pathname,"/contact");assert.equal(target.searchParams.get("intent"),"event");assert.equal(target.searchParams.get("slug"),native.slug);
 assert.equal(target.searchParams.get("sourceBlock"),"event-register-list");assert.equal(target.hash,"#lead-form");
 const second=actions("/events/january-meet-second",true);assert(second[1].props.href.includes("slug=january-meet-second"));
 for(const flag of [false,undefined])assert.equal(actions("/events/"+native.slug,flag).length,1);
 assert.equal(actions("/events/forged?slug=wrong",true).length,1);
 assert.equal(actions("https://example.org/events/forged",true).length,1);
});
test("native publication and registration gate alone admits a true-only CTA bit",()=>{
 const allowed=freshEvent(native,now)!;
 assert.equal(allowed.registrationAvailable,true);
 for(const flag of [false,undefined,null,"true",1]){
  const closed=freshEvent({...native,hasApplicationForm:flag},now)!;
  assert.equal(closed.registrationAvailable,undefined);
 }
 for(const bad of [{...native,status:"draft"},{...native,cancelled:true},{...native,postponed:true},{...native,startDate:"2026-12-24T02:00:00Z",endDate:"2026-12-24T03:00:00Z"}]){
  assert.equal(freshEvent(bad,now),undefined);
 }
 const admitted=projectUpdate({card:{...allowed,hasApplicationForm:true,privateAudit:"PRIVATE"} as UpdateCandidate["card"],publicReady:true,schedule:{start:allowed.date,end:allowed.eventEnd}},parseUpdatesFilter({type:"events"}),now)?.item;
 assert.equal(admitted?.registrationAvailable,true);assert(admitted&&!JSON.stringify(admitted).includes("PRIVATE"));assert(!Object.hasOwn(admitted,"hasApplicationForm"));
 const article=freshArticle({id:5,slug:"city-story",title:"История",status:"published",_status:"published",publishedAt:"2026-12-24T04:00:00Z"},now)!;
 const forged=projectUpdate({card:{...article,registrationAvailable:true},publicReady:true,publication:{value:article.date,precision:"instant"}},parseUpdatesFilter(),now)?.item;
 assert(forged);assert.equal(forged.registrationAvailable,undefined);
 const forgedEvent=projectUpdate({card:{...allowed,registrationAvailable:"true"} as unknown as UpdateCandidate["card"],publicReady:true,schedule:{start:allowed.date,end:allowed.eventEnd}},parseUpdatesFilter({type:"events"}),now)?.item;
 assert(forgedEvent);assert.equal(forgedEvent.registrationAvailable,undefined);
});
test("actual home and archive cards select the same event actions and preserve native slug",()=>{
 for(const item of [freshEvent(native,now)!,freshEvent({...native,hasApplicationForm:false},now)!]){
  const archive=FreshnessCard({item}) as React.ReactElement;
  const home=HomeFreshness({cards:[item]}) as React.ReactElement;
  const track=(home.props as {children:React.ReactElement}).children;
  const li=(track.props as {children:React.ReactElement[]}).children[0];
  const node=(li.props as {children:React.ReactElement}).children;
  const homeCard=(node.type as (p:unknown)=>React.ReactElement)(node.props);
  const a=(archive.props as {actions:React.ReactElement}).actions,b=(homeCard.props as {actions:React.ReactElement}).actions;
  assert.equal(a.type,EventCardActions);assert.equal(b.type,EventCardActions);
  assert.deepEqual(a.props,b.props);
  assert.equal((a.props as {href:string}).href,"/events/"+native.slug);
  assert.equal((a.props as {registrationAvailable?:true}).registrationAvailable,item.registrationAvailable);
 }
});
function nativeLinks(node:React.ReactNode):React.ReactNode{
 if(Array.isArray(node))return node.map(nativeLinks);
 if(!React.isValidElement(node))return node;
 const p=node.props as {href?:string;children?:React.ReactNode;className?:string;"aria-label"?:string};
 if(typeof node.type==="object"&&typeof p.href==="string")return createElement("a",{href:p.href,className:p.className,"aria-label":p["aria-label"]},nativeLinks(p.children));
 return React.cloneElement(node as React.ReactElement<{children?:React.ReactNode}>,{},nativeLinks(p.children));
}
test("registration header renders canonical title, actual date/time/location/price and detail link at the form",async()=>{
 const fake={find:async()=>({docs:[native]})} as unknown as Payload;
 const event=await readEventRegistration(fake,native.slug,now);assert(event);
 const body=renderToStaticMarkup(nativeLinks(EventRegistrationContext({event}))).replace(/\u00a0/gu," ");
 assert.match(body,/data-event-registration-context="true"/u);
 assert.match(body,/Чайная встреча/u);assert.match(body,/4 января, 10:00 - 11:30/u);
 assert.match(body,/Музей · Улица 5/u);assert.match(body,/750 ₽/u);
 assert.match(body,/href="\/events\/january-meet-first"/u);
 assert.match(body,/Заявка не является подтверждением брони или оплатой/u);
 const missing=renderToStaticMarkup(nativeLinks(EventRegistrationContext({event:{...event,price:null,venue:null,address:null}})));
 assert.match(missing,/Стоимость уточняется/u);assert(!missing.includes("data-event-registration-place"));
 assert.equal(await readEventRegistration(fake,"forged-slug",now),null);
 const contact=readFileSync(new URL("../app/(site)/contact/page.tsx",import.meta.url),"utf8");
 const anchor=contact.indexOf('id="lead-form"'),context=contact.indexOf("<EventRegistrationContext",anchor),form=contact.indexOf("<ContactForm",anchor);
 assert(anchor>=0&&context>anchor&&form>context,"context must occur inside actual anchor and before form");
 assert(!contact.includes("{eventRegistration.dateLabel}"),"old duplicated sidebar summary removed");
 assert(contact.includes("eventSlug={eventRegistration?.slug"));assert(contact.includes("sourceSlug={eventRegistration?.slug"));
 assert(contact.includes("if (!eventRegistration) return"));
});
test("native catalogue uses shared CTA renderer; only detail poster gets a subtle contain shadow",()=>{
 const list=readFileSync(new URL("../app/(site)/events/page.tsx",import.meta.url),"utf8");
 assert(list.includes("EventCardActions href={href}")&&list.includes("canRegisterForEvent(event)"));
 const home=readFileSync(new URL("../lib/home-freshness/server.ts",import.meta.url),"utf8"),archive=readFileSync(new URL("../lib/home-freshness/updates-server.ts",import.meta.url),"utf8");
 assert(home.includes("hasApplicationForm:true")&&archive.includes("hasApplicationForm:true"));
 const detail=readFileSync(new URL("../app/(site)/events/[slug]/page.tsx",import.meta.url),"utf8");
 assert(detail.includes("<EventPoster media={event.coverImage} title={calendar.title} detail"));
 const css=readFileSync(new URL("../components/events/event-poster.module.css",import.meta.url),"utf8");
 assert.match(css,/\.image\s*\{[^}]*object-fit:\s*contain/u);assert.match(css,/\.detail\s*\{[^}]*box-shadow:/u);
 assert(!/\.poster\s*\{[^}]*box-shadow:/u.test(css),"shadow only detail");
});
