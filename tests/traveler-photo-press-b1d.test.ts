import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import "./register-css-module-stub.mjs";
import {readPhotoDayDetail} from "@/lib/home-freshness/photo-day-server";
import {projectPhotoDay} from "@/lib/home-freshness/photo-day";
import {pressArchiveAnchor} from "@/lib/press-archive-anchor";
import type {PhotoDoc} from "@/lib/photo-adapter";
import type {PassportMedia} from "@/lib/passport-media";
Object.assign(globalThis,{React});
const {PhotoCard}=await import("@/components/photos/photo-card");
const {PhotoDetailClient}=await import("@/components/photos/photo-detail-client");
const {PassportMediaSection}=await import("@/components/passport/passport-media");
const now=new Date("2026-12-27T06:00:00Z");
const day="2026-12-27";
const image={id:1,url:"/api/media/file/city-photo.webp",filename:"city-photo.webp",visibility:"public",width:800,height:550,alt:"City view"};
const row=(extra:Record<string,unknown>={}):PhotoDoc=>({id:1,title:"Синтетическое фото",slug:"city-photo",description:"Синтетическое описание",category:"streets",photoType:"old",year:1920,status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"licensed",licenseText:"CC BY 4.0",authorName:"Photographer",sourceName:"Archive",sourceUrl:"https://commons.wikimedia.org/wiki/File:City-photo",publishedAt:"2026-12-26T16:01:00Z",image,...extra}) as unknown as PhotoDoc;
type Client=Parameters<typeof readPhotoDayDetail>[0];
const response=(docs:PhotoDoc[],extra:Record<string,unknown>={})=>({...{docs:docs,totalDocs:docs.length,hasNextPage:false,page:1},...extra});
const fake=(result:unknown):Client=>({find:async()=>result}) as unknown as Client;
const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("native detail is the same strict public original/rights as the admitted day",async()=>{
 let args:Record<string,unknown>|undefined;
 const result=await readPhotoDayDetail(({find:async(a:Record<string,unknown>)=>{args=a;return response([row({pairedPhoto:{...row(),sourceUrl:"PRIVATE"}})]);}} as unknown as Client),"city-photo",now);
 assert.equal(result.state,"ready");
 if(result.state!=="ready")assert.fail();
 assert.equal(result.day,day);
 assert.deepEqual(result.photo,projectPhotoDay(day,[row()],true,now).photos[0]);
 assert.equal(result.photo.originalImageUrl,image.url);
 assert.equal(result.photo.licenseText,"CC BY 4.0");
 assert.equal(result.photo.sourceUrl,"https://commons.wikimedia.org/wiki/File:City-photo");
 assert(!JSON.stringify(result).includes("PRIVATE"));
 assert(args);
 assert.equal(args.draft,false);assert.equal(args.overrideAccess,false);assert.equal(args.limit,2);assert.equal(args.depth,1);
 assert.match(JSON.stringify(args.where),/"slug":{"equals":"city-photo"}/);
 assert.doesNotMatch(JSON.stringify(args.where),/publishedAt/);assert.match(JSON.stringify(args.select),/"publishedAt":true/);
 assert.doesNotMatch(JSON.stringify(args.select),/pairedPhoto|relatedArticles|relatedRoutes|submittedBy/);
});
test("legacy undated public photo detail preserves the exact original/rights but never joins an album",async()=>{
 for(const publishedAt of [undefined,null,""]){
  const legacy=row({publishedAt,updatedAt:now.toISOString(),createdAt:now.toISOString()});
  const result=await readPhotoDayDetail(fake(response([legacy])),"city-photo",now);
  assert.equal(result.state,"ready");
  if(result.state!=="ready")assert.fail();
  assert.equal(result.day,null);
  assert.equal(result.photo.publishedAt,undefined);
  assert.equal(result.photo.originalImageUrl,image.url);
  assert.equal(result.photo.authorName,"Photographer");
  assert.equal(result.photo.licenseText,"CC BY 4.0");
  assert.equal(result.photo.sourceUrl,"https://commons.wikimedia.org/wiki/File:City-photo");
  assert.deepEqual(projectPhotoDay(day,[legacy],true,now),{state:"limited",photos:[]});
 }
 for(const extra of [{status:"draft"},{moderationStatus:"pending"},{permissionConfirmed:false},{rightsType:"unknown"},{licenseText:""},{authorName:""},{sourceUrl:"https://foo.test/private?token=a"},{image:1},{image:{...image,visibility:"private"}},{image:{...image,filename:"other.webp"}},{image:{...image,url:"https://external.com/file.webp"}}]){
  assert.deepEqual(await readPhotoDayDetail(fake(response([row({...extra,publishedAt:null})])),"city-photo",now),{state:"missing"});
 }
 for(const publishedAt of [" ","2026-12-27","2026-02-31T12:00:00Z","not-a-date","2026-12-27T06:01:00Z"]){
  assert.deepEqual(await readPhotoDayDetail(fake(response([row({publishedAt})])),"city-photo",now),{state:"missing"});
 }
});
test("native detail denies draft, unlicensed, private, incomplete and forged data and distinguishes missing from failure",async()=>{
 for(const extra of [{status:"draft"},{moderationStatus:"pending"},{permissionConfirmed:false},{rightsType:"unknown"},{licenseText:""},{authorName:""},{sourceUrl:"https://foo.test/private?token=a"},{image:1},{image:{...image,visibility:"private"}},{image:{...image,url:"https://external.com/file.webp"}},{publishedAt:"2026-12-27T06:01:00Z"}]){
  assert.deepEqual(await readPhotoDayDetail(fake(response([row(extra)])),"city-photo",now),{state:"missing"});
 }
 for(const bad of [response([row()],{totalDocs:2}),response([row()],{hasNextPage:true}),response([row()],{page:2}),response([row(),row()]),response([row({slug:"wrong"})]),response([row({id:-1})])]){
  assert.deepEqual(await readPhotoDayDetail(fake(bad),"city-photo",now),{state:"unavailable"});
 }
 assert.deepEqual(await readPhotoDayDetail(fake(response([])),"city-photo",now),{state:"missing"});
 assert.deepEqual(await readPhotoDayDetail(({find:async()=>{throw Error("db offline")}} as unknown as Client),"city-photo",now),{state:"unavailable"});
 assert.deepEqual(await readPhotoDayDetail(fake(response([row()])),"../admin",now),{state:"missing"});
});
// Standalone Node does not provide the Next Link/Image runtime. Keep actual
// React structure and props; replace only these two runtime host wrappers.
function nativeHosts(node:React.ReactNode):React.ReactNode{
 if(Array.isArray(node))return React.Children.map(node,nativeHosts);
 if(!React.isValidElement(node))return node;
 const props=node.props as {href?:string;src?:string;alt?:string;className?:string;children?:React.ReactNode};
 if(typeof node.type==="object"&&props.src&&typeof props.alt==="string")return React.createElement("img",{src:props.src,alt:props.alt,className:props.className});
 if(typeof node.type==="object"&&typeof props.href==="string")return React.createElement("a",{href:props.href,className:props.className},nativeHosts(props.children));
 return React.cloneElement(node as React.ReactElement<{children?:React.ReactNode}>,{},nativeHosts(props.children));
}

test("native photo gallery has real 16:9 contain frame, native action, full rights and detail does not open unrelated site flows",()=>{
 const photo=projectPhotoDay(day,[row()],true,now).photos[0];
 const body=renderToStaticMarkup(nativeHosts(PhotoCard({photo,travelerMode:true})));
 assert.match(body,/href="\/my\/photos\/city-photo"/);
 assert.match(body,/aspect-video/);assert.match(body,/object-contain/);
 assert.match(body,/Photographer/);assert.match(body,/CC BY 4\.0/);
 assert.doesNotMatch(body,/href="\/explore\/photos\//);
 assert.equal(PhotoCard({photo}).props.children.props.href,"/explore/photos/city-photo");
 const detail=renderToStaticMarkup(nativeHosts(PhotoDetailClient({photo,similar:[],travelerDay:day})));
 assert.match(detail,/href="\/my\/photos\?publishedDay=2026-12-27"/);
 assert.match(detail,/href="\/my\/updates\?type=photos"/);
 assert.match(detail,/Синтетическое описание/);assert.match(detail,/CC BY 4\.0/);
 assert.match(detail,/https:\/\/commons\.wikimedia\.org\/wiki\/File:City-photo/);
 assert.doesNotMatch(detail,/href="\/(?:explore|map|contact|souvenirs|ar-postcards)(?:\/|"|\?)/);
});
test("verified legacy photo back goes to native collection, never a fabricated day or the website",async()=>{
 const result=await readPhotoDayDetail(fake(response([row({publishedAt:null})])),"city-photo",now);
 assert.equal(result.state,"ready");
 if(result.state!=="ready")assert.fail();
 const body=renderToStaticMarkup(nativeHosts(PhotoDetailClient({photo:result.photo,similar:[],travelerDay:result.day})));
 assert.match(body,/href="\/my\/updates\?type=photos"/);
 assert.match(body,/Photographer/);assert.match(body,/CC BY 4\.0/);
 assert.doesNotMatch(body,/publishedDay=|href="\/(?:explore|map|contact|souvenirs|ar-postcards)(?:\/|"|\?)/);
 assert.match(read("app/(traveler)/my/photos/[slug]/page.tsx"),/travelerDay=\{result.day\}/);
});
test("native press section preserves canonical hash, shared card, only published actual source with explicit external action",()=>{
 const item:PassportMedia={outlet:"Синтетическое СМИ",title:"Публикация",description:"Синтетический текст",type:"article",status:"published",url:"https://example.com/news",publishedAt:day};
 const html=renderToStaticMarkup(React.createElement(PassportMediaSection,{enabled:true,items:[item,{...item,url:"https://example.com/draft",status:"draft"}],mode:"all",travelerMode:true}));
 assert.match(html,new RegExp('id="'+pressArchiveAnchor(item.url)+'"'));
 assert.match(html,/data-card-kind="press"/);
 assert.match(html,/href="https:\/\/example\.com\/news" target="_blank" rel="noopener noreferrer"/);
 assert.match(html,/Читать публикацию на внешнем сайте/);
 assert.doesNotMatch(html,/example\.com\/draft/);
 const website=renderToStaticMarkup(React.createElement(PassportMediaSection,{enabled:true,items:[item],mode:"all"}));
 assert.doesNotMatch(website,/>Читать публикацию на внешнем сайте</);
});
test("native pages request the canonical public source and explicitly distinguish unavailable and no content",()=>{
 const gallery=read("app/(traveler)/my/photos/page.tsx"),detail=read("app/(traveler)/my/photos/[slug]/page.tsx"),press=read("app/(traveler)/my/press/page.tsx");
 assert.match(gallery,/readPublishedPhotoDay\(day,now\)/);assert.match(gallery,/photoDayArchiveStatus\(result,photos.length,false\)/);
 assert.match(gallery,/result\?\.state==="ready"\?result.photos:\[\]/);assert.match(gallery,/href="\/my\/updates\?type=photos"/);
 assert.match(detail,/readPublishedPhotoDayDetail\(slug,new Date\(\)\)/);assert.match(detail,/result.state==="missing"\)notFound\(\)/);
 assert.match(detail,/result.state!=="ready"/);assert.match(press,/getPublicPress\(\)/);assert.match(press,/unavailable\?/);assert.match(press,/mode="all" travelerMode/);
 for(const source of [gallery,detail,press]){assert.match(source,/index:false,follow:false/);assert.doesNotMatch(source,/allowDemoFallback|redirect\(|<iframe/);}
});
