import assert from "node:assert/strict";
import test from "node:test";
import React,{createElement} from "react";
import "./register-css-module-stub.mjs";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import type {FreshCard} from "../lib/home-freshness/policy";
import type {UpdateCandidate,UpdateItem} from "../lib/home-freshness/feed-policy";
Object.assign(globalThis,{React});
const {FreshnessCard,HomeFreshness}=await import("../components/home/home-freshness");
const {EditorialCard,EditorialCardAction}=await import("../components/visual/editorial-card");
const {EventCardActions}=await import("../components/events/event-card-actions");
const {ExploreMaterialCard}=await import("../components/explore/explore-material-card");
const {freshEvent,freshArticle}=await import("../lib/home-freshness/policy");
const {projectUpdate,parseUpdatesFilter}=await import("../lib/home-freshness/feed-policy");
const {pressArchiveAnchor}=await import("../lib/press-archive-anchor");
const now=new Date("2026-12-27T04:00:00Z");
const published="2026-12-25T04:00:00.000Z";
const announcementAt="2026-12-26T04:00:00.000Z";
const longSummary="Содержательный авторский текст о городе, его истории и деталях маршрута. ".repeat(3).trim();
const media={url:"/api/media/file/qa-shared-card.webp",alt:"Синтетическое изображение",width:900,height:600,caption:"Подпись"};

function home(item:FreshCard){
 const top=HomeFreshness({cards:[item]});
 const leaf=top.props.children.props.children[0].props.children;
 assert.equal(leaf.type,FreshnessCard,"home must use the exported renderer itself");
 assert.equal(leaf.props.dataKey,item.key);
 return leaf.type(leaf.props);
}
function archive(item:UpdateItem){return FreshnessCard({item,headingLevel:3});}
function projected(candidate:UpdateCandidate,filter:Parameters<typeof parseUpdatesFilter>[0]={}){
 const result=projectUpdate(candidate,parseUpdatesFilter(filter),now);assert(result);
 return result.item;
}
// Standalone Next exposes Image/Link as module namespaces. Expand the actual
// server action components then map those native elements for DOM comparison.
function native(node:React.ReactNode):React.ReactNode{
 if(Array.isArray(node))return React.Children.map(node,native);
 if(!React.isValidElement(node))return node;
 const props=node.props as {src?:string;alt?:string;width?:number;height?:number;href?:string;children?:React.ReactNode;className?:string;"aria-label"?:string};
 if(node.type===EventCardActions||node.type===EditorialCardAction)return native((node.type as (p:unknown)=>React.ReactNode)(props));
 if(typeof node.type==="object"&&typeof props.src==="string"&&typeof props.alt==="string")return createElement("img",{src:props.src,alt:props.alt,width:props.width,height:props.height});
 if(typeof node.type==="object"&&typeof props.href==="string")return createElement("a",{href:props.href,className:props.className,"aria-label":props["aria-label"]},native(props.children));
 return React.cloneElement(node as React.ReactElement<{children?:React.ReactNode}>,{},native(props.children));
}
function html(card:ReturnType<typeof FreshnessCard>){
 assert.equal(card.type,EditorialCard);
 return renderToStaticMarkup(native(EditorialCard(card.props))).replace(/\u00a0/gu," ")
  .replace(/ data-fresh-(?:kind|key)="[^"]*"/gu,"");
}
function assertSame(item:FreshCard,update:UpdateItem){
 const a=archive(update),b=home(item);
 assert.equal(a.type,b.type);
 assert.equal(a.props.headingLevel,b.props.headingLevel);
 assert.equal(a.props.dataKey,undefined);assert.equal(b.props.dataKey,item.key);
 assert.equal(html(a),html(b),"rendered metadata, native content, media and actions must match");
 return {a,b};
}

test("actual native event card shares label, full summary, venue then price and guarded CTA in every feed",()=>{
 const nativeEvent={id:81,slug:"qa-event",title:"Синтетическая прогулка",status:"published",startDate:"2027-01-04T02:00:00Z",endDate:"2027-01-04T03:30:00Z",subtitle:"Небольшое пояснение",description:"О встрече: "+longSummary,venue:"Музей",address:"Улица 5",price:"750 ₽",hasApplicationForm:true};
 for(const withAnnouncement of [false,true])for(const registered of [false,true]){
  const placement=withAnnouncement?{announcementAt}:undefined;
  const item=freshEvent({...nativeEvent,hasApplicationForm:registered},now,placement)!;
  assert(item);
  const candidate={card:item,publicReady:true,schedule:{start:item.date,end:item.eventEnd},placement};
  const upcoming=projected(candidate,{type:"events"});
  const {a,b}=assertSame(item,upcoming);
  const full=html(b);assert.equal(a.props.label,"Мероприятие");assert.equal(b.props.label,"Мероприятие");
  assert.equal(a.props.summary,b.props.summary);assert(String(a.props.summary).length>96);
  assert(full.indexOf("Музей")<full.indexOf("750"),full);
  assert(full.includes("4 января")&&full.includes("10:00")&&full.includes("11:30"));
  assert.equal(full.includes("Анонс:"),withAnnouncement);
  assert.equal(full.includes("Записаться"),registered);
  assert.equal(full.includes("hasApplicationForm"),false);
  assert.equal(full.includes("data-card-layout=\"text\""),true);
  if(withAnnouncement){
   const editorial=projected(candidate,{type:"events",view:"announced"});
   assert.equal(editorial.dateKind,"announcement");
   assert.equal(html(archive(editorial)),full,"actual announcement and calendar time both visible, not exchanged");
  }
 }
});

test("route keeps complete existing projected copy and native destination; no home-only truncation",()=>{
 const item:FreshCard={key:"route:23",kind:"route",scope:"irkutsk-baikal",title:"Авторский маршрут",summary:longSummary,canonicalHref:"/map/qa-route",dateKind:"published",date:published,media};
 const update=projected({card:item,publicReady:true,publication:{value:published,precision:"instant"}});
 const {a,b}=assertSame(item,update);
 assert(a.props.summary.length>96);assert.equal(a.props.summary,b.props.summary);
 const body=html(b);assert(body.includes("qa-route")&&body.includes("qa-shared-card.webp"));
 assert.match(body,/data-card-layout="visual"/);
});

test("press and photo batch preserve native credit/source and text-led fallback identically",()=>{
 const originalHref="https://news.example.com/qa-press";
 const press:FreshCard={key:"press:qa-press",kind:"press",scope:"irkutsk-baikal",title:"Публикация о проекте",summary:longSummary,canonicalHref:"/press#"+pressArchiveAnchor(originalHref),originalHref,dateKind:"published",date:"2026-12-25",sourceName:"Издание",sourceMark:{...media,id:8},media};
 const pressArchive=projected({card:press,publicReady:true,publication:{value:press.date,precision:"civil"}});
 const p=assertSame(press,pressArchive);assert.equal(p.a.props.media,undefined);assert.equal(p.b.props.media,undefined);
 assert(!html(p.b).includes("Опубликовано:"));assert(html(p.b).includes("Издание"));
 const photo:FreshCard={key:"photo-day:2026-12-25",kind:"photo-day",scope:"irkutsk-baikal",title:"Пополнение фотоархива",summary:"13 фотографий в подборке за эту дату.",canonicalHref:"/explore/photos?publishedDay=2026-12-25",dateKind:"published",date:"2026-12-25",media:{...media,id:12,width:1600,height:900,photoDayFrame:{fit:"original",mediaId:12,imageSrc:media.url}},photoCredit:{photoTitle:"Синтетическая фотография",author:"Автор",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:City-photo"}};
 for(const item of [photo,{...photo,photoCredit:undefined}]){
  const update=projected({card:item,publicReady:true,publication:{value:item.date,precision:"civil"}});
  const {b}=assertSame(item,update);
  assert.equal(Boolean(b.props.media),Boolean(item.photoCredit));
  assert.equal(Boolean(b.props.credit),Boolean(item.photoCredit));
  assert(html(b).includes("publishedDay=2026-12-25"));
 }
 const stale={...photo,media:{...photo.media!,id:999}};
 const stalePair=assertSame(stale,projected({card:stale,publicReady:true,publication:{value:stale.date,precision:"civil"}}));
 assert.match(html(stalePair.b),/data-card-layout="text"/);
 assert.doesNotMatch(html(stalePair.b),/<figure|<img|data-photo-day-framing|data-photo-day-crop-note/);
});

test("canonical article renderer remains shared and receives only heading/data key context",()=>{
 const nativeArticle={id:91,slug:"qa-story",title:"Городская история",excerpt:longSummary,category:"history",status:"published",_status:"published",publishedAt:published};
 const item=freshArticle(nativeArticle,now,{announcementAt})!;
 const update=projected({card:item,publicReady:true,publication:{value:published,precision:"instant"},placement:{announcementAt},taxonomy:{category:"history"}});
 const a=archive(update),b=home(item);
 assert.equal(a.type,ExploreMaterialCard);assert.equal(b.type,ExploreMaterialCard);
 assert.deepEqual(a.props.material,b.props.material);assert.deepEqual(a.props.contextDate,b.props.contextDate);
 assert.equal(a.props.headingLevel,b.props.headingLevel);
 assert.equal(a.props.dataKey,undefined);assert.equal(b.props.dataKey,item.key);
 const fallback=FreshnessCard({item:{...item,articlePresentation:undefined}});
 assert.equal(fallback.type,EditorialCard);assert.equal(fallback.props.media,undefined);
});

test("only container layout and existing carousel mechanism differ, not a second renderer",()=>{
 const source=readFileSync(new URL("../components/home/home-freshness.tsx",import.meta.url),"utf8"),
  page=readFileSync(new URL("../components/home/updates-archive.tsx",import.meta.url),"utf8"),
  homeCss=readFileSync(new URL("../components/home/home-freshness.module.css",import.meta.url),"utf8"),
  archiveCss=readFileSync(new URL("../app/(site)/updates/updates.module.css",import.meta.url),"utf8");
 assert.equal((source.match(/<EditorialCard kind=/gu)||[]).length,1);
 assert(!source.includes("HomeFreshnessCard")&&!source.includes("homePreviewText("));
 assert(source.includes("<FreshnessCard item={item} dataKey={item.key}/>" ));
 assert(page.includes('<FreshnessCard item={item} headingLevel={level} siteDisclosure={scope==="traveler"}/>' ));
 assert(source.includes("<FreshnessTrack count={cards.length}")&&source.includes("<li key={item.key}"));
 assert(homeCss.includes("scroll-snap-type:x mandatory")&&homeCss.includes("mask-image:linear-gradient(to right"));
 assert(homeCss.includes('data-dragging="true"')&&homeCss.includes("grid-auto-columns:"));
 assert(!homeCss.includes(".previewFacts"));
 assert.match(archiveCss,/\.grid\{[^}]*align-items:stretch/);
 assert.match(archiveCss,/\.grid li\{display:flex;min-width:0\}/);
 assert.doesNotMatch(archiveCss,/\.grid[^}]*height:\s*\d/);
});
