import test from "node:test";
import assert from "node:assert/strict";
import {photoDayFor,photoDayBounds,photoDayKey,photoDayHref,projectPhotoDay,PHOTO_DAY_LIMIT} from "@/lib/home-freshness/photo-day";
import {getPhotoDayUpdates,photoArchiveUpperBound} from "@/lib/home-freshness/photo-day-server";
import {projectUpdate,parseUpdatesFilter,pageMergedUpdates,decodeUpdatesCursor,compareUpdateKey,type UpdateCandidate} from "@/lib/home-freshness/feed-policy";
import {editorialWindowStart} from "@/lib/home-freshness/policy";
import {pressArchiveAnchor} from "@/lib/press-archive-anchor";
import type {PhotoDoc} from "@/lib/photo-adapter";
const now=new Date("2026-12-27T06:00:00Z"),day="2026-12-27",oldDay="2026-12-26";
const image={id:1,url:"/api/media/file/city-photo.webp",filename:"city-photo.webp",visibility:"public",width:800,height:550,alt:"City view"};
const row=(id=1,extra:Record<string,unknown>={}):PhotoDoc=>({id,title:"City "+id,slug:"city-"+id,description:"City photograph",category:"streets",photoType:"old",year:1920,status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"licensed",licenseText:"CC BY 4.0",authorName:"Photographer",sourceName:"Archive",sourceUrl:"https://commons.wikimedia.org/wiki/File:City-photo",publishedAt:"2026-12-26T16:01:00Z",image,...extra}) as unknown as PhotoDoc;
const group=(d=day,docs=[row()])=>projectPhotoDay(d,docs,true,now);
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
   if(args.limit===1)return {docs:eligible.slice(0,1)};
   if(range.greater_than_equal===photoDayBounds(day).start)return {docs:eligible,hasNextPage:true,totalDocs:201};
   return {docs:eligible,hasNextPage:false,totalDocs:eligible.length};
 }} as unknown as Parameters<typeof getPhotoDayUpdates>[0];
 const r=await getPhotoDayUpdates(fake,now,3);assert.equal(r.state,"limited");
 assert.deepEqual(r.candidates.map(c=>c.card.key),[photoDayKey(oldDay)]);
 assert(calls.every(x=>x.overrideAccess===false&&x.draft===false));
 assert(!JSON.stringify(calls).includes("updatedAt"));
});
