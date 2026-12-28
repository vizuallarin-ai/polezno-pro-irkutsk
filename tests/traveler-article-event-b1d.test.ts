import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import type {Payload} from "payload";
import {readPublicExploreMaterial,type ExploreMaterialView} from "../lib/explore";
import {readTravelerArticleCover,travelerArticleDetail,travelerEventDetail} from "../lib/traveler/article-event";
import {readPublicEvent} from "../lib/events/registration-server";

const media={id:8,visibility:"public",filename:"article-cover.webp",url:"/media/article-cover.webp",alt:"Архив",width:1600,height:900,caption:"Подпись",mimeType:"image/webp"};
const article={id:1,slug:"city-history",title:"История города",category:"history",status:"published",_status:"published",authorName:"Автор",excerpt:"Авторский текст",content:{root:{type:"root",children:[]}},coverImage:media,coverUrl:"/images/other.webp"};
const page=(docs:object[])=>({docs,totalDocs:docs.length,hasNextPage:false});
const fake=(find:(options:Record<string,unknown>)=>unknown)=>({find:async(options:Record<string,unknown>)=>find(options)}) as unknown as Payload;

test("strict native article resolves public identity and canonical cover without using draft/demo",async()=>{
 const found=await readPublicExploreMaterial(fake(options=>{
  assert.equal(options.collection,"articles");assert.equal(options.overrideAccess,false);assert.equal(options.draft,false);
  assert.deepEqual(options.where,{and:[{slug:{equals:article.slug}},{and:[{_status:{equals:"published"}},{status:{equals:"published"}}]}]});
  return page([article]);
 }),article.slug);
 assert(found);assert.equal(found.source,"cms");assert.equal(found.title,article.title);
 assert.equal(found.authorName,article.authorName);assert.equal(found.coverUrl,"/api/media/file/article-cover.webp");assert.equal(found.coverMediaId,"8");
 assert.equal(await readPublicExploreMaterial(fake(()=>page([])),article.slug),null);
 for(const patch of [{status:"draft"},{_status:"draft"},{slug:"other"},{coverImage:{...media,visibility:"private"}},{coverImage:8},{title:"Демо-маршрут",slug:"demo-route"}]){
  assert.equal(await readPublicExploreMaterial(fake(()=>page([{...article,...patch}])),article.slug),null);
 }
 await assert.rejects(readPublicExploreMaterial(fake(()=>{throw Error("database down")}),article.slug),/database down/);
 await assert.rejects(readPublicExploreMaterial(fake(()=>({docs:[],totalDocs:1,hasNextPage:false})),article.slug),/incomplete directory/);
 await assert.rejects(readPublicExploreMaterial(fake(()=>page([article,article])),article.slug),/ambiguous article/);
 assert.equal(await readPublicExploreMaterial(fake(()=>{throw Error("must not query")}),"../secret"),null);
});

test("strict article cover never replaces a missing/private relation and binds only an identical public file",async()=>{
 const dto=await readPublicExploreMaterial(fake(()=>page([article])),article.slug) as ExploreMaterialView;
 const photo={id:9,slug:"public-photo",title:"Фото",category:"modern-irkutsk",photoType:"modern",status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"own_photo",authorName:"Автор фото",sourceName:"Архив автора",image:media};
 const read=(mediaRows:object[],photoRows:object[])=>fake(options=>{
  assert.equal(options.overrideAccess,false);
  if(options.collection==="media")return page(mediaRows);
  assert.equal(options.collection,"photos");assert.equal(options.draft,false);
  return page(photoRows);
 });
 const cover=await readTravelerArticleCover(read([media],[photo]),dto);
 assert(cover);assert.equal(cover.media.url,dto.coverUrl);assert.equal(cover.photo?.authorName,"Автор фото");assert.equal(cover.canCover,true);
 assert.equal(await readTravelerArticleCover(read([],[photo]),dto),undefined);
 assert.equal(await readTravelerArticleCover(read([{...media,visibility:"private"}],[photo]),dto),undefined);
 assert.equal(await readTravelerArticleCover(read([{...media,url:"/media/other.webp",filename:"other.webp"}],[photo]),dto),undefined);
 assert.equal(await readTravelerArticleCover(read([media],[{...photo,image:{...media,id:77}}]),dto),undefined);
 assert.equal((await readTravelerArticleCover(read([media],[]),dto))?.canCover,false);
 assert.equal((await readTravelerArticleCover(read([media],[{...photo,permissionConfirmed:false}]),dto))?.canCover,false);
 await assert.rejects(readTravelerArticleCover(fake(options=>{if(options.collection==="media")return page([media]);throw Error("media credits unavailable")}),dto),/media credits unavailable/);
});

test("event native reader preserves public registration source and fails on database error",async()=>{
 const event={id:1,slug:"winter-event",title:"Зимняя встреча",status:"published",category:"culture",startDate:"2027-01-05T01:00:00Z",endDate:"2027-01-05T02:00:00Z",price:"600 ₽",hasApplicationForm:true};
 assert.equal((await readPublicEvent(fake(options=>{assert.equal(options.overrideAccess,false);return page([event])}),event.slug))?.price,"600 ₽");
 assert.equal(await readPublicEvent(fake(()=>page([{...event,status:"draft"}])),event.slug),null);
 await assert.rejects(readPublicEvent(fake(()=>{throw Error("database down")}),event.slug),/database down/);
 assert.equal(await travelerArticleDetail("../secret"),null);assert.equal(await travelerEventDetail("../secret"),null);
});

test("both details are native app pages; event inquiry is explicit and articles reuse safe Lexical renderer",()=>{
 const a=readFileSync(new URL("../app/(traveler)/my/articles/[slug]/page.tsx",import.meta.url),"utf8");
 const e=readFileSync(new URL("../app/(traveler)/my/events/[slug]/page.tsx",import.meta.url),"utf8");
 for(const source of [a,e]){
  assert.match(source,/back="\/my\/updates"/);
  assert.match(source,/robots:\{index:false,follow:false\}/);
  assert.doesNotMatch(source,/\bredirect\(|<iframe|post\(/);
 }
 assert.match(a,/<LexicalContent data=\{article.content/);assert.match(a,/CardPhotoCredit/);assert.match(a,/travelerHref\(/);
 assert.match(e,/canRegisterForEvent\(event,now\)/);assert.match(e,/eventPublicDateLabel\(calendar\)/);assert.match(e,/formatEventPrice\(calendar.price\)/);
 assert.match(e,/>Записаться на сайте</);assert.match(e,/EventPoster/);
});
