import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import React from "react";
import "./register-css-module-stub.mjs";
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
