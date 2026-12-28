import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import React from "react";
import "./register-css-module-stub.mjs";
import {travelerContentHref} from "../lib/traveler/content-navigation";
import {archiveHref} from "../lib/traveler/updates-navigation";
import {parseUpdatesFilter,UPDATE_TYPES,UPDATE_TOPICS} from "../lib/home-freshness/feed-policy";
Object.assign(globalThis,{React});
const {EventCardActions}=await import("../components/events/event-card-actions");
const {MaterialVisualCard}=await import("../components/visual/material-visual-card");
const {freshArticle}=await import("../lib/home-freshness/policy");
const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("all native archive filter and paging links retain same typed parameters and in-app pathname",()=>{
 for(const type of UPDATE_TYPES)for(const topic of UPDATE_TOPICS)for(const view of ["announced",undefined]){
  const filter=parseUpdatesFilter({type,topic,view});const s=archiveHref("site",filter,"YWJjZA"),t=archiveHref("traveler",filter,"YWJjZA");
  assert.equal(t,"/my"+s);assert.equal(new URL(t,"https://example.invalid").pathname,"/my/updates");
 }
 assert.equal(archiveHref("traveler",parseUpdatesFilter({type:"https://bad.invalid",topic:"private"})),"/my/updates");
});
test("shared archive uses canonical server source and both route wrappers, not a second feed or hidden site exit",()=>{
 const shared=read("components/home/updates-archive.tsx"),site=read("app/(site)/updates/page.tsx"),app=read("app/(traveler)/my/updates/page.tsx"),current=read("components/traveler/traveler-current.tsx");
 assert.match(site,/UpdatesArchive query=\{await searchParams\} scope="site"/);assert.match(app,/UpdatesArchive query=\{await searchParams\} scope="traveler"/);
 assert.match(shared,/getUpdatesPage\(filter,\{cursor:cursorInput,now\}\)/);assert.match(shared,/archiveHref\(scope,next,cursor\)/);assert.match(shared,/scope==="site"&&<nav/);
 assert.match(current,/href="\/my\/updates"/);assert.match(current,/siteDisclosure/);assert.match(app,/robots:\{index:false,follow:false\}/);
 assert.match(read("next.config.ts"),/source: "\/my\/updates", headers: \[\{ key: "Cache-Control", value: "private, no-store, max-age=0"/);
});
test("intermediate app links explicitly disclose site destination without changing public actions",()=>{
 const props={href:"/events/qa-event",title:"Тест",registrationAvailable:true};
 const publicActions=EventCardActions(props),appActions=EventCardActions({...props,siteDisclosure:true});
 const children=(el:React.ReactElement)=>React.Children.toArray((el.props as {children:React.ReactNode}).children).filter(React.isValidElement).map(x=>x.props as {href:string;children:string});
 assert.deepEqual(children(appActions).map(x=>x.href),children(publicActions).map(x=>x.href));
 assert.deepEqual(children(appActions).map(x=>x.children),["Подробнее на сайте","Записаться на сайте"]);
 assert.deepEqual(children(publicActions).map(x=>x.children),["Подробнее","Записаться"]);
 const item=freshArticle({id:9,slug:"qa-story",title:"История",status:"published",_status:"published",publishedAt:"2026-12-24T04:00:00Z"},new Date("2026-12-25T04:00:00Z"));
 assert(item?.articlePresentation);const card=MaterialVisualCard({material:item.articlePresentation,siteDisclosure:true});
 assert.equal(card.props.title,"История");assert.equal(card.props.actions.props.children,"Читать на сайте");
});

test("native content routing admits only known public card destinations",()=>{
 const cases=[["/map/qa-route","/my/routes/qa-route"],["/places/qa-place","/my/places/qa-place"],["/explore/qa-story","/my/articles/qa-story"],["/events/qa-event","/my/events/qa-event"],["/explore/photos/qa-photo","/my/photos/qa-photo"],["/explore/photos?publishedDay=2026-12-27","/my/photos?publishedDay=2026-12-27"],["/press#press-0123456789abcdef01234567","/my/press#press-0123456789abcdef01234567"]];
 for(const [input,want] of cases)assert.equal(travelerContentHref(input),want);
 for(const bad of ["https://example.org/map/qa-route","//map/qa-route","/map/a%2Fb?secret=1","/explore/photos?publishedDay=2026-02-31","/explore/photos","/admin/collections","/press#wrong"])assert.equal(travelerContentHref(bad),null,bad);
});
