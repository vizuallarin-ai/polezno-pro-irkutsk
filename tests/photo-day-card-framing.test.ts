import {syntheticGeometryProofs} from "./photo-day-geometry-fixture";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import "./register-css-module-stub.mjs";
import {renderToStaticMarkup} from "react-dom/server";
import {photoDayGeometry,photoDayFrameForMedia,photoDayVisualMode} from "@/lib/photo-day-card-framing";
import {projectPhotoDay,photoDayHref} from "@/lib/home-freshness/photo-day";
import {projectUpdate,parseUpdatesFilter,type UpdateCandidate} from "@/lib/home-freshness/feed-policy";
import type {PhotoDoc} from "@/lib/photo-adapter";
import type {FreshCard} from "@/lib/home-freshness/policy";
Object.assign(globalThis,{React});
const {EditorialCard}=await import("../components/visual/editorial-card");
const {FreshnessCard,HomeFreshness}=await import("../components/home/home-freshness");
const now=new Date("2026-12-27T06:00:00Z"),day="2026-12-27";
function row(id:number,width:unknown,height:unknown,extra:Record<string,unknown>={}):PhotoDoc{
 return {id,title:"Photo "+id,slug:"photo-"+id,description:"City photograph",category:"streets",photoType:"old",year:1920,status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"licensed",licenseText:"CC BY 4.0",authorName:"Photographer "+id,sourceName:"Archive "+id,sourceUrl:"https://commons.wikimedia.org/wiki/File:City-photo-"+id,publishedAt:"2026-12-26T16:01:00Z",
 image:{id:100+id,url:"/api/media/file/city-photo-"+id+".webp",filename:"city-photo-"+id+".webp",visibility:"public",width,height,alt:"City view "+id},...extra} as PhotoDoc;
}
const group=(docs:PhotoDoc[])=>projectPhotoDay(day,docs,true,now,syntheticGeometryProofs(docs));
function projected(card:FreshCard){
 const candidate:UpdateCandidate={card,publicReady:true,publication:{value:day,precision:"civil"}};
 return projectUpdate(candidate,parseUpdatesFilter(),now)?.item;
}
test("exact native 16:9 or authorized >=75% retained pixels; 4:3 boundary is exact",()=>{
 assert.equal(photoDayGeometry(1600,900)?.exact,true);
 assert.equal(photoDayGeometry(1600,1200)?.canCover,true);
 assert.equal(photoDayGeometry(1600,1200)?.loss,.25);
 assert.equal(photoDayGeometry(1600,1201)?.canCover,false);
 assert.equal(photoDayGeometry(1500,1000)?.canCover,true);
 assert.equal(photoDayGeometry(2100,900)?.canCover,true);
 for(const [w,h] of [[1200,1600],[900,900],[2500,900]])assert.equal(photoDayGeometry(w,h)?.canCover,false);
 for(const [w,h] of [[undefined,900],[1600,undefined],[NaN,900],[1600,900.5],[0,900]])assert.equal(photoDayGeometry(w,h),undefined);
});
test("photo-day crop requires exact original raw rights, never user_permission or ND; a natural full frame needs no crop",()=>{
 const natural=group([row(1,1600,900,{rightsType:"user_permission",licenseText:undefined})]);
 assert.equal(natural.card?.media?.url,"/api/media/file/city-photo-1.webp");
 assert.deepEqual(natural.card?.media?.photoDayFrame,{fit:"original",mediaId:101,imageSrc:"/api/media/file/city-photo-1.webp"});assert.equal(photoDayVisualMode(natural.card?.media),"original");
 const crop=group([row(2,1600,1200)]),m=crop.card?.media;
 assert.deepEqual(m?.photoDayFrame,{fit:"cover",mediaId:102,imageSrc:"/api/media/file/city-photo-2.webp"});
 assert.equal(photoDayFrameForMedia(m?.photoDayFrame,m)?.mediaId,102);
 assert.equal(crop.card?.photoCredit?.author,"Photographer 2");
 assert.equal(crop.card?.photoCredit?.sourceLabel,"Archive 2");
 assert.equal(crop.card?.photoCredit?.sourceUrl,"https://commons.wikimedia.org/wiki/File:City-photo-2");
 assert.equal(crop.card?.photoCredit?.license,"CC BY 4.0");
 assert.equal(crop.card?.photoCredit?.modification,undefined);
 for(const extra of [{rightsType:"user_permission"},{licenseText:"CC BY-ND 4.0"},{licenseText:"CC BY 4.0 + extra terms"},{rightsType:"own_photo",authorName:"unknown"},{rightsType:"public_domain",sourceUrl:undefined}]){
  const r=group([row(3,1600,1200,extra)]);assert.equal(r.card?.media,undefined);assert.equal(r.card?.photoCredit,undefined);
  // A published photograph remains in the same-day gallery if otherwise admitted.
  if(extra.rightsType==="user_permission"||extra.licenseText?.includes("ND"))assert.equal(r.photos.length,1);
 }
 const rejected=group([row(3,1600,1200,{rightsType:"unknown"})]);
 assert.equal(rejected.photos.length,0);assert.equal(rejected.card,undefined);
 const own=group([row(4,1500,1000,{rightsType:"own_photo",licenseText:undefined})]);
 assert.equal(photoDayVisualMode(own.card?.media),"cover");
 const publicDomain=group([row(5,1500,1000,{rightsType:"public_domain",licenseText:undefined})]);
 assert.equal(photoDayVisualMode(publicDomain.card?.media),"cover");
});
test("rank same eligible day deterministically by usable pixels and comparable geometry, not first slug or category alone",()=>{
 const owner=row(1,1200,1600,{rightsType:"user_permission",slug:"a-owner"});
 const almost=row(2,1600,920,{category:"streets",slug:"c-streets"});
 const exactPeople=row(3,1920,1080,{category:"people",slug:"b-people"});
 const widerNonpeople=row(4,1600,1200,{category:"streets",slug:"d-other"});
 const unpublished=row(5,1920,1080,{status:"draft",slug:"a-draft"});
 const tiny=row(6,160,90,{slug:"a-tiny"});
 const docs=[owner,exactPeople,almost,widerNonpeople,unpublished,tiny];
 const a=group(docs),b=group([...docs].reverse());
 assert.deepEqual(a,b);assert.equal(a.photos.length,5);
 assert.equal(a.card?.media?.url,"/api/media/file/city-photo-2.webp");
 assert.equal(a.card?.photoCredit?.author,"Photographer 2");
 assert.match(a.card?.summary??"",/^5 /);
 assert.deepEqual(a.photos.map(x=>x.slug),["a-owner","a-tiny","b-people","c-streets","d-other"]);
 const quality=group([widerNonpeople,exactPeople]);assert.equal(quality.card?.media?.url,"/api/media/file/city-photo-3.webp");
 const badDay=group([owner,row(7,1920,1080,{publishedAt:"2026-12-25T18:00:00Z"})]);
 assert.deepEqual(badDay,{state:"limited",photos:[]});
 const undated=group([owner,row(8,1920,1080,{publishedAt:undefined})]);
 assert.deepEqual(undated,{state:"limited",photos:[]});
});
test("all denied/portrait/missing dimensions retain complete album but no image area or card credit",()=>{
 const rows=[row(1,1200,1600,{rightsType:"user_permission"}),row(2,1600,1200,{licenseText:"CC BY-ND 4.0"}),row(3,undefined,900),row(4,1600,1201),row(5,1600,900.5)];
 const g=group(rows);
 assert.equal(g.state,"ready");assert.equal(g.photos.length,5);
 assert(g.card);assert.equal(g.card.media,undefined);assert.equal(g.card.photoCredit,undefined);
 assert.equal(g.card.canonicalHref,photoDayHref(day));assert.equal(g.card.date,day);
 assert.match(g.card.summary??"",/^5 /);
 assert.equal(g.photos[0].originalImageUrl,"/api/media/file/city-photo-1.webp");
 assert.equal(g.photos[0].authorName,"Photographer 1");
 const archive=projected(g.card);assert.equal(archive?.media,undefined);assert.equal(archive?.photoCredit,undefined);
 assert.equal(archive?.canonicalHref,g.card.canonicalHref);assert.equal(archive?.date,day);
});
test("archive only preserves exact framed or original native media identity; stale frame and private data do not leak",()=>{
 const crop=group([row(1,1600,1200,{submittedByContact:"PRIVATE"})]).card!;
 const m=crop.media!;
 const archive=projected(crop)!;
 assert.equal(archive.media?.photoDayFrame?.mediaId,m.id);
 assert.deepEqual(archive.media?.photoDayFrame,m.photoDayFrame);
 assert(!JSON.stringify(archive).includes("PRIVATE"));
 const natural=group([row(2,1600,900,{rightsType:"user_permission"})]).card!;
 assert.equal(photoDayVisualMode(projected(natural)?.media),"original");
 const originalMedia=natural.media!;
 for(const bad of [{...originalMedia,id:777},{...originalMedia,url:"/api/media/file/replacement.webp"},{...originalMedia,photoDayFrame:undefined}]){
  assert.equal(projected({...natural,media:bad})?.media,undefined);
 }
 for(const bad of [{...m,id:999},{...m,url:"/api/media/file/replacement.webp"},{...m,height:1201},{...m,photoDayFrame:{...m.photoDayFrame,rawRights:"PRIVATE"}},{...m,photoDayFrame:undefined}]){
  const changed=projected({...crop,media:bad as typeof m});
  assert.equal(changed?.media,undefined);assert.equal(changed?.photoCredit,undefined);
  assert.equal(changed?.canonicalHref,crop.canonicalHref);assert.equal(changed?.summary,crop.summary);
  assert(!JSON.stringify(changed).includes("PRIVATE"));
 }
 assert.equal(projected({...crop,photoCredit:undefined})?.media,undefined);
 const route:UpdateCandidate={card:{key:"route:1",kind:"route",scope:"irkutsk-baikal",title:"Route",canonicalHref:"/map/route-1",media:m},publication:{precision:"instant",value:"2026-12-27T01:00:00Z"},publicReady:true};
 assert.equal(projectUpdate(route,parseUpdatesFilter(),now)?.item.media?.photoDayFrame,undefined);
});
const nativeImages=(node:React.ReactNode):React.ReactNode=>{
 if(Array.isArray(node))return node.map(nativeImages);
 if(!React.isValidElement(node))return node;
 const props=node.props as {src?:string;alt?:string;className?:string;children?:React.ReactNode};
 if(typeof node.type==="object"&&typeof props.src==="string"&&typeof props.alt==="string")return React.createElement("img",{src:props.src,alt:props.alt,className:props.className});
 return React.cloneElement(node as React.ReactElement<{children?:React.ReactNode}>,{},nativeImages(props.children));
};
function htmlFor(item:FreshCard){
 return renderToStaticMarkup(nativeImages(EditorialCard({kind:"photo-day",label:"Photo archive",title:item.title,media:item.media,credit:item.photoCredit?"Credit":undefined,summary:item.summary,editorialDate:item.date,actions:React.createElement("a",{href:item.canonicalHref},"Album")})));
}
test("shared home/archive card receives the verified signal; original/crop/text DOM is truthful and never a portrait strip",()=>{
 const crop=group([row(1,1600,1200)]).card!;
 const archive=FreshnessCard({item:crop}),home=HomeFreshness({cards:[crop]}).props.children.props.children[0].props.children;
 const h=home.type(home.props);
 for(const x of [archive,h]){
  assert.equal(x.type,EditorialCard);assert.deepEqual(x.props.media.photoDayFrame,crop.media?.photoDayFrame);
  assert.equal(x.props.credit.props.author,crop.photoCredit?.author);
  assert.equal(x.props.actions.props.href,crop.canonicalHref);
 }
 const cropHtml=htmlFor(crop);
 assert.match(cropHtml,/data-photo-day-framing="cover"/);assert.match(cropHtml,/filledImage/);assert.match(cropHtml,/data-photo-day-crop-note/);
 assert.match(cropHtml,/city-photo-1.webp/);assert.match(cropHtml,/Credit/);
 assert.doesNotMatch(cropHtml,/portraitStrip|portraitNote/);
 const original=group([row(2,1600,900,{rightsType:"user_permission"})]).card!,originalHtml=htmlFor(original);
 assert.match(originalHtml,/data-photo-day-framing="original"/);assert.doesNotMatch(originalHtml,/filledImage|data-photo-day-crop-note|portraitStrip|portraitNote/);
 const text=group([row(3,1200,1600,{rightsType:"user_permission"})]).card!;
 const bad=htmlFor({...crop,media:{...crop.media!,id:999}});
 for(const html of [htmlFor(text),bad,htmlFor({...crop,photoCredit:undefined})]){
  assert.match(html,/data-card-layout="text"/);assert.doesNotMatch(html,/<figure|<img|data-home-media|data-photo-day-crop-note|portraitStrip|portraitNote|Credit/);
  assert.match(html,/publishedDay=2026-12-27/);assert.match(html,/2026-12-27/);
 }
});
