import assert from "node:assert/strict";
import test from "node:test";
import React,{createElement} from "react";
import "./register-css-module-stub.mjs";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import type {FreshCard} from "../lib/home-freshness/policy";
Object.assign(globalThis,{React});
const {EditorialCard,EditorialCardAction}=await import("../components/visual/editorial-card");
const {FreshnessCard,HomeFreshness}=await import("../components/home/home-freshness");
const {freshEvent,freshPress}=await import("../lib/home-freshness/policy");
// Node's standalone loader exposes Next Image as a module namespace. Convert
// only the already-projected image node to its native DOM analogue; keep the
// actual shared component, metadata, figure condition and props under test.
function nativeImages(node:React.ReactNode):React.ReactNode{
 if(Array.isArray(node))return node.map(nativeImages);
 if(!React.isValidElement(node))return node;
 const props=node.props as {src?:string;alt?:string;width?:number;height?:number;children?:React.ReactNode};
 if(typeof node.type==="object"&&typeof props.src==="string"&&typeof props.alt==="string")return createElement("img",{src:props.src,alt:props.alt,width:props.width,height:props.height});
 return React.cloneElement(node as React.ReactElement<{children?:React.ReactNode}>,{},nativeImages(props.children));
}
const text=(node:React.ReactNode)=>renderToStaticMarkup(nativeImages(node)).replace(/\u00a0/gu," ");
const cover={url:"/api/media/file/hidden-native-preview.png",alt:"NATIVE-PHOTO",caption:"NATIVE-CREDIT",width:720,height:1080};
const logo={url:"/api/media/file/source-mark.webp",alt:"Source",width:200,height:100};
const nativeAction=createElement("a",{href:"/native"}, "Читать");
test("press text shell shows only small public source mark, metadata, native description and action; preview art retained in input but never rendered",()=>{
 const body=text(EditorialCard({kind:"press",label:"СМИ о нас",title:"Источник выпуска",sourceName:"Нативная редакция",media:cover,sourceMark:logo,editorialDate:createElement("time",{dateTime:"2026-12-24"},"24 декабря"),summary:"Полное описание опубликованной статьи.",actions:nativeAction}));
 assert.match(body,/data-card-layout="text"/u);assert.match(body,/data-press-source-mark="circle"/u);assert.match(body,/source-mark/u);
 assert.match(body,/Нативная редакция/u);assert.match(body,/24 декабря/u);assert.match(body,/Полное описание/u);assert.match(body,/href="\/native"/u);
 assert(!/data-home-media|<figure|NATIVE-PHOTO|NATIVE-CREDIT|hidden-native-preview|Источник публикации|Опубликовано:/u.test(body));
 assert.equal((body.match(/<img /gu)||[]).length,1);
});
test("event text shell keeps actual prominent time, subtitle, description and price/location, never emits poster or credit",()=>{
 const body=text(EditorialCard({kind:"event",label:"Мероприятие",title:"Встреча",media:cover,schedule:createElement("time",{dateTime:"2027-01-04T10:00:00+08:00"},"4 января · 10:00"),subtitle:"Серия встреч",summary:"Подробное описание встречи.",facts:createElement("div",null,"Место · 750 ₽"),credit:"NATIVE-CREDIT",actions:nativeAction}));
 assert.match(body,/data-card-layout="text"/u);assert.match(body,/data-editorial-schedule="true"/u);assert.match(body,/eventSchedule/u);
 for(const marker of ["4 января · 10:00","Встреча","Серия встреч","Подробное описание","Место · 750 ₽"])assert(body.includes(marker),marker);
 assert(!/data-home-media|<figure|NATIVE-PHOTO|NATIVE-CREDIT|hidden-native-preview|<img /u.test(body));
});
test("routes and excursions preserve portrait artwork; article and place images fill the common frame; credit and actions remain intact",()=>{
 for(const kind of ["route","excursion"] as const){
  const body=text(EditorialCard({kind,label:kind,title:"Материал",media:cover,actions:nativeAction}));
  assert.match(body,/data-card-layout="visual"/u);assert.match(body,/data-home-media="portrait"/u);assert.match(body,/NATIVE-PHOTO/u);assert.match(body,/NATIVE-CREDIT/u);assert.match(body,/Фото/u);
 }
 for(const kind of ["article","place"] as const){
  const body=text(EditorialCard({kind,label:kind,title:"A complete long title",media:cover,credit:"NATIVE-CREDIT-DETAIL",summary:"Native description",actions:nativeAction}));
  assert.match(body,/data-home-media="image"/u);
  assert.match(body,/compactVisual/u);
  assert.match(body,/line-clamp-3/u);
  assert.match(body,/NATIVE-CREDIT-DETAIL/u);
  assert.match(body,/NATIVE-CREDIT/u);
  assert.doesNotMatch(body,/portraitStrip|portraitNote/u);
 }
 const internal=EditorialCardAction({href:"/events/real",children:"Подробнее"});
 assert.equal(internal.props.href,"/events/real");assert.equal(internal.props["data-card-action"],"default");assert.match(internal.props.className,/action/u);
 const external=EditorialCardAction({href:"https://example.org/article",children:"Читать",external:true});
 assert.equal(external.props.target,"_blank");assert.equal(external.props.rel,"noopener noreferrer");
 assert.equal(external.props.href,"https://example.org/article");assert.equal(typeof external.props.children,"string");
 const explicit=EditorialCardAction({href:"https://example.org/source",children:"Source",ariaLabel:"Read source",external:true});
 const externalHtml=text(explicit);assert.match(externalHtml,/aria-label="Read source"/u);assert.match(externalHtml,/target="_blank" rel="noopener noreferrer"/u);assert.doesNotMatch(externalHtml,/<svg|\u2197/u);
 const primary=EditorialCardAction({href:"/contact?intent=event#lead-form",children:"Записаться",primary:true});
 assert.equal(primary.props["data-card-action"],"primary");
});
test("photo daily batch shares home/archive shell, exact public cover credit and filtered archive action",()=>{
 const item:FreshCard={kind:"photo-day",key:"photo-day:2026-12-24",scope:"irkutsk-baikal",title:"Фотоархив",dateKind:"published",date:"2026-12-24",canonicalHref:"/explore/photos?publishedDay=2026-12-24",media:{...cover,id:12,width:1600,height:900,photoDayFrame:{fit:"original",mediaId:12,imageSrc:cover.url}},photoCredit:{author:"Photographer",photoTitle:"Public photo",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:City-photo"}};
 const archive=FreshnessCard({item}),home=HomeFreshness({cards:[item]}),track=home.props.children,card=track.props.children[0].props.children,rendered=card.type(card.props);
 for(const x of [archive,rendered]){
  assert.equal(x.type,EditorialCard);assert.equal(x.props.media.url,cover.url);
  assert.equal(x.props.credit.props.author,"Photographer");
  assert.equal(x.props.actions.props.href,item.canonicalHref);
  assert.match(x.props.actions.props.ariaLabel,/24 \u0434\u0435\u043a\u0430\u0431\u0440\u044f 2026/u);
  const body=text(EditorialCard({...x.props,actions:nativeAction}));
  assert.match(body,/data-card-kind="photo-day"/);assert.match(body,/data-card-layout="visual"/);assert.match(body,/CC BY 4.0/);assert.match(body,/Photographer/);
 }
 const portraitDay=FreshnessCard({item:{...item,media:{...cover,id:12}}});
 const portraitHtml=text(EditorialCard({...portraitDay.props,actions:nativeAction}));
 assert.match(portraitHtml,/data-card-layout="text"/);assert.doesNotMatch(portraitHtml,/<figure|portraitStrip|NATIVE-PHOTO/);
 const noCover=FreshnessCard({item:{...item,media:undefined,photoCredit:undefined}});
 assert.match(text(EditorialCard({...noCover.props,actions:nativeAction})),/data-card-layout="text"/);
 // Both native feed paths must suppress a stale visual if its bound credit is absent.
 const withoutCredit={...item,photoCredit:undefined};
 const archiveWithout=FreshnessCard({item:withoutCredit});
 const homeWithout=HomeFreshness({cards:[withoutCredit]}).props.children.props.children[0].props.children;
 const renderedWithout=homeWithout.type(homeWithout.props);
 for(const fallback of [archiveWithout,renderedWithout]){
  assert.equal(fallback.props.media,undefined);
  assert.equal(fallback.props.credit,undefined);
  assert.match(text(EditorialCard({...fallback.props,actions:nativeAction})),/data-card-layout="text"/);
 }
 // New compact cover framing is deliberately limited to article/place kinds.
 assert.doesNotMatch(text(EditorialCard({...archive.props,actions:nativeAction})),/filledImage|compactVisual/);
});
const summary="Содержательный текст для опубликованной карточки, уточняющий тему и детали материала. ".repeat(3);
const pressItem:FreshCard={kind:"press",key:"press:actual",scope:"irkutsk-baikal",title:"Нативный заголовок",dateKind:"published",date:"2026-12-24",canonicalHref:"/press#actual",sourceName:"Редакция",sourceMark:{...logo,alt:"Source"},media:cover,summary};
test("home and archive use one text-led shell, keep fuller supplied press copy and plain publication date",()=>{
 const archive=FreshnessCard({item:pressItem});assert.equal(archive.type,EditorialCard);assert.equal(archive.props.media,undefined);
 const home=HomeFreshness({cards:[pressItem]});
 const track=home.props.children;const card=track.props.children[0].props.children;
 const rendered=card.type(card.props);assert.equal(rendered.type,EditorialCard);assert.equal(rendered.props.media,undefined);
 assert.equal(rendered.props.summary,archive.props.summary);assert(String(rendered.props.summary).length>96);
 for(const item of [archive,rendered]){
  const body=text(EditorialCard({...item.props,actions:nativeAction}));
  assert(!body.includes("Опубликовано:"));assert.match(body,/data-card-layout="text"/u);assert.match(body,/Редакция/u);
 }
});
test("event/press projection retains more meaningful native facts and existing asset identity without inventing records",()=>{
 const now=new Date("2026-12-25T04:00:00Z");
 const event=freshEvent({id:82,slug:"actual-meet",title:"Встреча",subtitle:"Цикл",status:"published",startDate:"2027-01-04T02:00:00Z",description:"Введение.\n\nЧто делаем: "+summary,venue:"Музей",address:"Улица",price:"750 ₽",coverImage:{id:12,visibility:"public",filename:"hidden-native-preview.png",...cover}},now);
 assert(event);assert(event.summary?.startsWith("Содержательный"));assert((event.summary?.length||0)>96);assert.equal(event.venue,"Музей");assert.equal(event.address,"Улица");assert.equal(event.price,"750 ₽");assert.equal(event.media?.url,cover.url);
 const press=freshPress({outlet:"Редакция",title:"Публикация",description:summary,publishedAt:"2026-12-24",url:"https://example.org/story",type:"article",status:"published",topic:"passport"} as Parameters<typeof freshPress>[0],now);
 assert(press);assert((press.summary?.length||0)>96);
});
test("source catalogue adapters hide card posters/photos but preserve full detail and passport assets",()=>{
 const eventList=readFileSync(new URL("../app/(site)/events/page.tsx",import.meta.url),"utf8");
 const eventDetail=readFileSync(new URL("../app/(site)/events/[slug]/page.tsx",import.meta.url),"utf8");
 const press=readFileSync(new URL("../components/passport/passport-media.tsx",import.meta.url),"utf8");
 assert(!eventList.includes("publicEventPoster"));assert(eventDetail.includes("publicEventPoster"));
 assert(!press.includes("media={item.image}"));assert(press.includes("item.image?.url")&&press.includes('mode!=="passport"'));
 assert(eventList.includes("EventCardActions href={href}")&&eventList.includes("canRegisterForEvent(event)"));
});
