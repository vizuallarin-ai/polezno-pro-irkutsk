import {syntheticGeometryProofs} from "./photo-day-geometry-fixture";
import test from "node:test";
import assert from "node:assert/strict";
import type {PhotoDoc} from "../lib/photo-adapter";
import {photoDayBounds,photoDayKey,photoDayHref,projectPhotoDay} from "../lib/home-freshness/photo-day";
import {projectUpdate,parseUpdatesFilter,type UpdateCandidate} from "../lib/home-freshness/feed-policy";
import {photoDayGeometry,photoDayVisualMode} from "../lib/photo-day-card-framing";
import {editorialWindowStart,effectiveEditorialClock} from "../lib/home-freshness/editorial-clock";

const now=new Date("2026-12-28T04:00:00Z"),oldDay="2026-11-27",recentDay="2026-12-28";
const data=[
 {slug:"a-owner-portrait",w:1200,h:1600,rightsType:"user_permission",licenseText:undefined},
 {slug:"b-authorized-landscape",w:1600,h:920,rightsType:"licensed",licenseText:"CC BY 4.0"},
 {slug:"c-original-people",w:1920,h:1080,rightsType:"user_permission",licenseText:undefined,category:"people"},
 {slug:"d-boundary-landscape",w:1600,h:1200,rightsType:"licensed",licenseText:"CC BY-SA 4.0"},
 {slug:"e-no-derivatives",w:1600,h:1200,rightsType:"licensed",licenseText:"CC BY-ND 4.0"},
 {slug:"f-unknown-license",w:1600,h:1200,rightsType:"licensed",licenseText:"CC BY 4.0 + extra terms"},
 {slug:"g-owner-landscape",w:1600,h:1200,rightsType:"user_permission",licenseText:undefined},
 {slug:"h-original-people-own",w:1600,h:900,rightsType:"own_photo",licenseText:undefined,category:"people"},
 {slug:"i-unknown-dimensions",w:undefined,h:900,rightsType:"licensed",licenseText:"CC BY 4.0"},
];
const ownerGeometry=[[3000,4509],[1280,852],[639,960],[3000,4509],[3000,4509],[639,960],[1280,852],[4509,3000],[639,960]];
const ownerRows=ownerGeometry.map(([w,h],i)=>({slug:"owner-permission-"+String(i+1).padStart(2,"0"),w,h,rightsType:"user_permission",licenseText:undefined,category:"streets"}));
function rows(day:string){
 return (day===oldDay?ownerRows:data).map((x,i)=>({id:i+1,slug:"qa-"+x.slug,title:"Synthetic "+x.slug,description:"Synthetic album member",photoType:"modern",category:x.category??"streets",status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:x.rightsType,licenseText:x.licenseText,authorName:"QA author "+i,sourceName:"QA source "+i,sourceUrl:"https://commons.wikimedia.org/wiki/File:QA-photo-"+i,publishedAt:new Date(Date.parse(photoDayBounds(day).start)+60_000).toISOString(),
 image:{id:100+i,url:"/api/media/file/qa-photo-"+i+".webp",filename:"qa-photo-"+i+".webp",visibility:"public",alt:"QA synthetic photo "+i,width:x.w,height:x.h}})) as unknown as PhotoDoc[];
}
function archive(day:string,card:NonNullable<ReturnType<typeof projectPhotoDay>["card"]>){
 const candidate:UpdateCandidate={card,publicReady:true,publication:{value:day,precision:"civil"}};
 return projectUpdate(candidate,parseUpdatesFilter({type:"photos"}),now)?.item;
}
test("synthetic 27 November nine-member permission-only album preserves every original and has no invented crop",()=>{
 const docs=rows(oldDay),result=projectPhotoDay(oldDay,docs,true,now,syntheticGeometryProofs(docs)),reversed=projectPhotoDay(oldDay,[...docs].reverse(),true,now,syntheticGeometryProofs(docs));
 assert.deepEqual(result,reversed);assert.equal(result.state,"ready");assert.equal(result.photos.length,9);
 assert.deepEqual(result.photos.map(x=>x.slug),ownerRows.map(x=>"qa-"+x.slug));
 const card=result.card!;assert(card);assert.equal(card.key,photoDayKey(oldDay));assert.equal(card.date,oldDay);assert.equal(card.canonicalHref,photoDayHref(oldDay));assert.match(card.summary!,/^9 /u);
 assert.equal(card.media,undefined);assert.equal(card.photoCredit,undefined);
 const projected=archive(oldDay,card)!;
 assert.equal(projected.media,undefined);assert.equal(projected.photoCredit,undefined);
 assert.equal(projected.date,oldDay);assert.equal(projected.summary,card.summary);assert.equal(projected.canonicalHref,card.canonicalHref);
 assert(Date.parse(photoDayBounds(oldDay).start)<Date.parse(editorialWindowStart(now)));
 assert.equal(effectiveEditorialClock({value:oldDay,precision:"civil"},undefined,now),undefined);
 assert.equal(effectiveEditorialClock({value:oldDay,precision:"civil"},undefined,now,true)?.date,oldDay);
 assert.deepEqual(projectPhotoDay(oldDay,docs.slice(0,8),false,now),{state:"limited",photos:[]});
});

test("separate recent mixed-rights album selects only same-day authorized landscape with bound frame and credit",()=>{
 const docs=rows(recentDay),result=projectPhotoDay(recentDay,docs,true,now,syntheticGeometryProofs(docs));assert.equal(result.state,"ready");assert.equal(result.photos.length,9);
 const card=result.card!;assert.equal(card.media?.url,"/api/media/file/qa-photo-1.webp");assert.equal(photoDayVisualMode(card.media),"cover");
 assert(photoDayGeometry(card.media?.width,card.media?.height)!.loss<=.25);assert.equal(card.photoCredit?.author,"QA author 1");
 const projected=archive(recentDay,card)!;assert.deepEqual(projected.media?.photoDayFrame,card.media?.photoDayFrame);
 assert.equal(projected.date,recentDay);assert.equal(projected.summary,card.summary);
 assert.equal(effectiveEditorialClock({value:recentDay,precision:"civil"},undefined,now)?.date,recentDay);
});
test("same day without legal full frame keeps truthful album rather than a portrait or invented photo; recent clock unchanged",()=>{
 const docs=rows(recentDay).filter((_,i)=>[0,4,5,6,8].includes(i));
 const result=projectPhotoDay(recentDay,docs,true,now,syntheticGeometryProofs(docs));assert.equal(result.state,"ready");assert.equal(result.photos.length,5);
 const card=result.card!;assert(card);assert.equal(card.media,undefined);assert.equal(card.photoCredit,undefined);
 assert.equal(card.date,recentDay);assert.match(card.summary!,/^5 /u);assert.equal(card.canonicalHref,photoDayHref(recentDay));
 const projected=archive(recentDay,card)!;assert.equal(projected.media,undefined);assert.equal(projected.photoCredit,undefined);
 assert.equal(effectiveEditorialClock({value:recentDay,precision:"civil"},undefined,now)?.date,recentDay);
});
