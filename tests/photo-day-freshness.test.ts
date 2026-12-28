import {syntheticGeometryProofs} from "./photo-day-geometry-fixture";
import test from "node:test";
import assert from "node:assert/strict";
import {photoDayFor,photoDayBounds,photoDayKey,photoDayHref,projectPhotoDay,photoDayArchiveStatus,photoDayRetryHref,photoCountLabel,PHOTO_DAY_LIMIT} from "@/lib/home-freshness/photo-day";
import {getPhotoDayUpdates,photoArchiveUpperBound} from "@/lib/home-freshness/photo-day-server";
import {projectUpdate,parseUpdatesFilter,updatesHref,pageMergedUpdates,decodeUpdatesCursor,compareUpdateKey,type UpdateCandidate} from "@/lib/home-freshness/feed-policy";
import {editorialWindowStart} from "@/lib/home-freshness/policy";
import {pressArchiveAnchor} from "@/lib/press-archive-anchor";
import type {PhotoDoc} from "@/lib/photo-adapter";
import manifest from "@/docs/owner-content/licensed-city-media/manifest.json";
import {getPhotoLicenseHref} from "@/lib/photo-license";
import {addCalendarDays} from "@/lib/events/calendar";
const now=new Date("2026-12-27T06:00:00Z"),day="2026-12-27",oldDay="2026-12-26";
const image={id:1,url:"/api/media/file/city-photo.webp",filename:"city-photo.webp",visibility:"public",width:800,height:550,alt:"City view"};
const row=(id=1,extra:Record<string,unknown>={}):PhotoDoc=>({id,title:"City "+id,slug:"city-"+id,description:"City photograph",category:"streets",photoType:"old",year:1920,status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"licensed",licenseText:"CC BY 4.0",authorName:"Photographer",sourceName:"Archive",sourceUrl:"https://commons.wikimedia.org/wiki/File:City-photo",publishedAt:"2026-12-26T16:01:00Z",image,...extra}) as unknown as PhotoDoc;
const group=(d=day,docs=[row()])=>projectPhotoDay(d,docs,true,now,syntheticGeometryProofs(docs));
const all=parseUpdatesFilter();
test("publication day is Irkutsk midnight, never capture year or routine edit; invalid/future/undated rows denied",()=>{
 assert.equal(photoDayFor("2026-12-26T15:59:59Z",now),oldDay);
 assert.equal(photoDayFor("2026-12-26T16:00:00Z",now),day);
 assert.deepEqual(photoDayBounds(day),{start:"2026-12-26T16:00:00.000Z",end:"2026-12-27T16:00:00.000Z"});
 for(const publishedAt of [undefined,null,"2026-12-27","2026-02-31T12:00:00Z","2026-12-27T06:01:00Z","2026-12-20T05:00:00Z"]){
  const r=group(day,[row(1,{publishedAt,updatedAt:now.toISOString(),createdAt:now.toISOString()})]);assert.equal(r.card,undefined);
 }
 assert.throws(()=>photoDayHref("2026-02-30"));
 assert.equal(editorialWindowStart(now),"2026-12-20T16:00:00.000Z");
});
test("whole day eligible batch deterministic cover credit, no partial count, no raw provenance or fallback",()=>{
 const a=group(day,[row(2),row(1)]),b=group(day,[row(1),row(2)]);
 assert.deepEqual(a,b);assert.equal(a.card?.key,photoDayKey(day));assert.equal(a.card?.canonicalHref,photoDayHref(day));assert.equal(a.card?.date,day);
 assert.match(a.card?.summary??"",/^2 /);assert.equal(a.card?.photoCredit?.author,"Photographer");
 assert.equal(a.card?.photoCredit?.licenseUrl,"https://creativecommons.org/licenses/by/4.0/");
 assert.equal(a.card?.media?.url,image.url);
 assert.deepEqual(projectPhotoDay(day,[row()],false,now),{state:"limited",photos:[]});
 assert.deepEqual(projectPhotoDay(day,[row(1),row(1)],true,now),{state:"limited",photos:[]});
 assert.equal(projectPhotoDay(day,Array.from({length:PHOTO_DAY_LIMIT+1},(_,i)=>row(i+1)),true,now).card,undefined);
 const denied=[{status:"draft"},{moderationStatus:"pending"},{permissionConfirmed:false},{rightsType:undefined},{rightsType:"unknown"},{licenseText:""},{authorName:""},{sourceUrl:"https://foo.test/private?token=a"},{image:1},{image:{...image,visibility:"private"}},{image:{...image,url:"/media/other.jpg"}},{image:{...image,url:"https://external.com/file.webp"}},{slug:"demo-product"}];
 assert.equal(group(day,denied.map((x,i)=>row(i+1,x))).card,undefined);
 const safe=group(day,[row(1,{submittedByContact:"SECRET",image:{...image,sourceReference:"SECRET"}})]);
 assert(!JSON.stringify(safe).includes("SECRET"));
});
test("photo-day cursor equal-day press/route; archive filters and exact link/clock, no duplicate",()=>{
 const make=(d:string,at:string):UpdateCandidate=>({card:group(d,[row(1,{publishedAt:at})]).card!,publicReady:true,publication:{value:d,precision:"civil"}});
 const batch=make(day,"2026-12-26T16:01:00Z"),older=make(oldDay,"2026-12-25T18:01:00Z");
 const originalHref="https://news.example.com/story",anchor=pressArchiveAnchor(originalHref)!;
 const press:UpdateCandidate={card:{key:"press:"+anchor,kind:"press",scope:"irkutsk-baikal",title:"P",canonicalHref:"/press#"+anchor,originalHref},publicReady:true,publication:{value:day,precision:"civil"}};
 // Tie order is lexical for nonnumeric special kinds; compare independently of press anchor.
 assert(compareUpdateKey(batch.card.key,press.card.key)<0);assert(compareUpdateKey(batch.card.key,"route:2")<0);
 const route:UpdateCandidate={card:{key:"route:2",kind:"route",scope:"irkutsk-baikal",title:"R",canonicalHref:"/map/walk"},publicReady:true,publication:{value:photoDayBounds(day).start,precision:"instant"}};
 const first=pageMergedUpdates([batch,older,batch,route,press],all,now,{limit:1});
 assert.deepEqual(first.items.map(x=>x.key),[batch.card.key]);assert(first.nextCursor);
 const cursor=decodeUpdatesCursor(first.nextCursor,all)!;assert.equal(cursor.time,Date.parse(photoDayBounds(day).start));
 assert.equal(photoArchiveUpperBound(cursor,now),photoDayBounds(day).start);
 assert.equal(photoArchiveUpperBound({...cursor,key:"article:1"},now),photoDayBounds(day).end);
 assert.equal(photoArchiveUpperBound({...cursor,key:"route:2",time:cursor.time+1},now),photoDayBounds(day).end);
 const second=pageMergedUpdates([batch,older,route,press],all,now,{cursor:first.nextCursor,limit:1});assert.equal(second.items[0].key,press.card.key);
 const third=pageMergedUpdates([batch,older,route,press],all,now,{cursor:second.nextCursor,limit:1});assert.equal(third.items[0].key,"route:2");
 const fourth=pageMergedUpdates([batch,older,route,press],all,now,{cursor:third.nextCursor,limit:1});assert.equal(fourth.items[0].key,older.card.key);
 assert.equal(projectUpdate({...batch,publication:{value:oldDay,precision:"civil"}},all,now),undefined);
 assert.equal(projectUpdate({...batch,card:{...batch.card,canonicalHref:"/admin"}},all,now),undefined);
 assert.equal(projectUpdate(batch,parseUpdatesFilter({type:"announcements"}),now),undefined);
 assert.equal(projectUpdate(batch,parseUpdatesFilter({type:"photos"}),now)?.item.photoCredit?.licenseUrl,"https://creativecommons.org/licenses/by/4.0/");
 assert.equal(projectUpdate(batch,parseUpdatesFilter({topic:"history"}),now),undefined);
});
test("archive adapter scans complete day and skips partial day without inventing exact count",async()=>{
 const calls:Record<string,unknown>[]=[];const docs=[row(),row(2,{publishedAt:"2026-12-25T18:01:00Z"})];
 const fake={find:async(args:Record<string,unknown>)=>{
   calls.push(args);
   const p=(args.where as {and:unknown[]}).and.at(-1) as {publishedAt:{less_than:string;greater_than_equal?:string}};
   const range=p.publishedAt;
   const eligible=docs.filter(x=>x.publishedAt!<range.less_than&&(!range.greater_than_equal||x.publishedAt!>=range.greater_than_equal));
   if(args.limit===1)return {docs:eligible.slice(0,1),hasNextPage:eligible.length>1,totalDocs:eligible.length,page:1};
   if(range.greater_than_equal===photoDayBounds(day).start)return {docs:eligible,hasNextPage:true,totalDocs:201};
   return {docs:eligible,hasNextPage:false,totalDocs:eligible.length};
 }} as unknown as Parameters<typeof getPhotoDayUpdates>[0];
 const r=await getPhotoDayUpdates(fake,now,3);assert.equal(r.state,"limited");
 assert.deepEqual(r.candidates.map(c=>c.card.key),[photoDayKey(oldDay)]);
 assert(calls.every(x=>x.overrideAccess===false&&x.draft===false));
 assert(!JSON.stringify(calls).includes("updatedAt"));
});

test("whole-day mixed malformed identity/date is limited, manifest only enriches exact media/source/rights",()=>{
 for(const extra of [{id:0},{id:-1},{id:1.5},{id:"bad"},{publishedAt:"2026-12-25T18:01:00Z"},{publishedAt:"not-a-date"},{publishedAt:undefined}])assert.deepEqual(group(day,[row(1),row(2,extra)]),{state:"limited",photos:[]});
 const entry=manifest.photos.find(x=>x.modification&&x.sourceTitle&&getPhotoLicenseHref(x.licenseText??manifest.license));assert(entry);
 const img={...image,filename:entry.filename,url:"/api/media/file/"+entry.filename,ownerMediaId:entry.id};
 const native={slug:entry.id,authorName:entry.author,sourceUrl:entry.sourcePage,licenseText:entry.licenseText??manifest.license,image:img};
 const matched=group(day,[row(1,native)]).card;assert(matched);assert.equal(matched.photoCredit?.photoTitle,entry.sourceTitle);assert.equal(matched.photoCredit?.modification,entry.modification);
 for(const replacement of [{image:{...img,filename:"replacement.webp",url:"/api/media/file/replacement.webp"}},{image:{...img,ownerMediaId:"different"}},{sourceUrl:"https://commons.wikimedia.org/wiki/File:Another.jpg"},{authorName:"Different Photographer"},{licenseText:"CC BY 2.0"}]){
  const replaced=group(day,[row(1,{...native,...replacement})]).card;assert(replaced);assert.equal(replaced.photoCredit?.modification,undefined);assert.equal(replaced.photoCredit?.photoTitle,"City 1");
 }
});
test("day archive count/status/retry are truthful and exact; incompatible photo topic resets",()=>{
 const complete=group(day,[row(1),row(2)]);
 assert.equal(photoDayArchiveStatus(complete,2,false).count,"За эту дату: 2 фотографии.");
 assert.equal(photoDayArchiveStatus(complete,1,true).count,"По выбранным фильтрам: 1 фотография. Всего за дату: 2 фотографии.");
 assert(photoDayArchiveStatus(complete,0,true).message.includes("фильтрам"));
 const empty=group(day,[]);assert.equal(photoDayArchiveStatus(empty,0,false).count,"За эту дату: 0 фотографий.");
 const limited=photoDayArchiveStatus({state:"limited",photos:complete.photos},2,true),unavailable=photoDayArchiveStatus({state:"unavailable",photos:[]},0,false);
 assert.equal(limited.count,undefined);assert.equal(unavailable.count,undefined);assert(limited.retry&&unavailable.retry);assert.notEqual(limited.message,unavailable.message);
 assert.equal(photoDayArchiveStatus(null,0,false).retry,false);
 const url=new URL(photoDayRetryHref(day,{category:"streets",year:"1920",street:"Карла Маркса"}),"https://example.com");
 assert.equal(url.pathname,"/explore/photos");assert.equal(url.searchParams.get("publishedDay"),day);assert.equal(url.searchParams.get("street"),"Карла Маркса");assert.equal(url.searchParams.get("year"),"1920");
 assert.equal(photoCountLabel(11),"11 фотографий");assert.equal(photoCountLabel(21),"21 фотография");
 assert.equal(parseUpdatesFilter({type:"photos",topic:"history"}).topic,"all");assert.equal(updatesHref(parseUpdatesFilter({type:"photos",topic:"history"})),"/updates?type=photos");
});
test("contradictory discovery metadata and complete-day page bounds fail closed, query budget explicit",async()=>{
 for(const discovery of [{docs:[],totalDocs:1,hasNextPage:false,page:1},{docs:[row()],totalDocs:0,hasNextPage:false,page:1},{docs:[row()],totalDocs:1,hasNextPage:false,page:2},{docs:[row()],totalDocs:1,hasNextPage:true,page:1},{docs:[row(0)],totalDocs:1,hasNextPage:false,page:1}]){
  const fake={find:async()=>discovery} as unknown as Parameters<typeof getPhotoDayUpdates>[0];
  const r=await getPhotoDayUpdates(fake,now,1);assert.deepEqual(r,{state:"unavailable",candidates:[]});
 }
 for(const bad of [{page:2,totalDocs:1,hasNextPage:false},{page:1,totalDocs:NaN,hasNextPage:false},{page:1,totalDocs:2,hasNextPage:false}]){
  let calls=0;const fake={find:async()=>{calls++;return calls===1?{docs:[row()],hasNextPage:false,totalDocs:1,page:1}:calls===2?{docs:[row()],...bad}:{docs:[],hasNextPage:false,totalDocs:0,page:1};}} as unknown as Parameters<typeof getPhotoDayUpdates>[0];
  const r=await getPhotoDayUpdates(fake,now,1);assert.deepEqual(r,{state:"limited",candidates:[]});assert.equal(calls,3);
 }
 let calls=0;const fake={find:async(args:{limit:number})=>{const current=Math.floor(calls++/2),at=photoDayBounds(addCalendarDays(day,-current)).start;const doc=row(current+1,{publishedAt:at});return args.limit===1?{docs:[doc],totalDocs:1,hasNextPage:false,page:1}:{docs:[doc],totalDocs:201,hasNextPage:true,page:1};}} as unknown as Parameters<typeof getPhotoDayUpdates>[0];
 const r=await getPhotoDayUpdates(fake,now,1);assert.deepEqual(r,{state:"limited",candidates:[]});assert.equal(calls,2*(1+8));
 const before=calls;await getPhotoDayUpdates(fake,now,26);assert.equal(calls,before);
});
