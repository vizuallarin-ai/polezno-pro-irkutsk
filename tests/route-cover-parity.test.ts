import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import React from "react";
import "./register-css-module-stub.mjs";
import {routeCardCoverSource,routeCardPortrait,routeNativeCoverPreview} from "../lib/route-card-cover-source";
import {DEFAULT_SITE_URL} from "../lib/site-url";
import {licensedCover,licensedCardCover} from "../lib/licensed-cover";
import {DEFAULT_CARD_FRAME} from "../lib/card-presentation";
Object.assign(globalThis,{React});
const {RelatedRouteArtwork,RouteVisualCard}=await import("../components/visual/route-visual-card");
const {ExperienceCard}=await import("../components/experiences/experience-card");
const {payloadRouteToRoute,payloadRouteToRouteDocument}=await import("../lib/payload-route-adapter");
const {routeToExperience}=await import("../lib/experiences");
const walk=(node:React.ReactNode):React.ReactElement[]=>React.Children.toArray(node).flatMap(n=>React.isValidElement(n)?[n,...walk((n.props as {children?:React.ReactNode}).children)]:[]);
const props=(x:React.ReactElement)=>x.props as Record<string,unknown>;
const first=(node:React.ReactNode,key:string,value:unknown)=>walk(node).find(x=>props(x)[key]===value);
const pilot="sekrety-karla-marksa-chast-1",url="/api/media/file/route-cover.webp";
const media={id:7,url:"/media/route-cover.webp",filename:"route-cover.webp",visibility:"public",mimeType:"image/webp",width:800,height:600,alt:"Cover",caption:"Credit text"};
const from=(raw:Record<string,unknown>)=>payloadRouteToRoute(payloadRouteToRouteDocument({id:11,title:"Test route",description:"Description",status:"published",slug:"test-route",...raw}));
test("one catalogue source decision: known approved legacy fallback, pilot only, explicit source wins",()=>{
 assert.equal(routeCardCoverSource("route",pilot,undefined).automaticMap,true);
 assert.equal(routeCardCoverSource("route",pilot,"/images/map-preview.svg").automaticMap,true);
 const legacy=routeCardCoverSource("route",pilot,"/media/route-cover.webp");
 assert.equal(legacy.url,url);assert.equal(legacy.automaticMap,false);
 assert.equal(routeCardCoverSource("excursion",pilot,undefined).automaticMap,false);
 const known=routeCardCoverSource("route","irkutsk-first-morning",undefined);
 assert.ok(known.approvedVisual);assert.match(known.url??"",/irkutsk-ornate-building/);
 assert.equal(routeCardCoverSource("route","irkutsk-first-morning","/media/route-cover.webp").approvedVisual,undefined);
 assert.equal(routeCardCoverSource("route","__proto__",undefined).approvedVisual,undefined);
 assert.equal(routeCardCoverSource("route","test-route","https://example.invalid/a.webp").url,undefined);
});
test("related route has the exact selected native media, matching card override and mobile inheritance",()=>{
 const presentation={v:1,mediaId:7,desktop:{fit:"cover",x:20,y:80,zoom:1.75},mobile:{fit:"contain"}};
 const route=from({cover:media,cardPresentation:presentation});
 const source=ExperienceCard({experience:routeToExperience(route)}).props.media;
 assert.equal(source?.url,url); assert.deepEqual(source?.presentation,presentation);
 const output=RelatedRouteArtwork({route});
 const frame=first(output,"data-card-presentation","true"); assert(frame);
 const style=props(frame).style as Record<string,unknown>;
 assert.deepEqual([style["--card-fit-d"],style["--card-pos-d"],style["--card-transform-d"],style["--card-fit-m"],style["--card-transform-m"]],["cover","20% 80%","scale(1.75)","contain","scale(1)"]);
 const image=first(output,"src",url);assert(image);assert.match(String(props(image).className),/presentedImage/);
 assert(first(output,"href","/map/test-route"));
 assert(first(output,"children","Credit text"));
});
test("unknown rights or new media do not activate any automatic crop; default portrait follows existing layout",()=>{
 const original=from({cover:media});
 const output=RelatedRouteArtwork({route:original});
 assert(!first(output,"data-card-presentation","true"));
 const image=first(output,"src",url);assert(image);assert.match(String(props(image).className),/previewImage/);
 assert.doesNotMatch(String(props(image).className),/filledImage|presentedImage/);
 const portrait=from({cover:{...media,width:600,height:800}});
 assert(first(RelatedRouteArtwork({route:portrait}),"data-home-media","portrait"));
 assert.equal(routeCardPortrait(600,800,false),true);assert.equal(routeCardPortrait(600,800,true),false);
 assert.deepEqual(DEFAULT_CARD_FRAME,{fit:"contain"});
 const stale=from({cover:media,cardPresentation:{v:1,mediaId:8,desktop:{fit:"cover",x:50,y:50,zoom:2}}});
 assert(!first(RelatedRouteArtwork({route:stale}),"data-card-presentation","true"));
});
test("pilot artwork attribution stays a sibling of the navigation link, no extra crop or nested links",()=>{
 const route=from({slug:pilot});
 const output=RelatedRouteArtwork({route});
 const image=first(output,"src","/map-assets/r1/street-base.webp");assert(image);assert.match(String(props(image).className),/filledImage/);
 const navigation=first(output,"href","/map/"+pilot),credit=first(output,"href","https://www.openstreetmap.org/copyright");
 assert(navigation&&credit);
 assert(!first(props(navigation).children as React.ReactNode,"href","https://www.openstreetmap.org/copyright"));
 assert(!first(RelatedRouteArtwork({route:from({slug:"another"})}),"src","/map-assets/r1/street-base.webp"));
});
test("unsupported legacy raw sources never become images; exact pilot map or type fallback without changing data",()=>{
 const rejected=[
  "https://example.invalid/legacy.jpg",
  "//example.invalid/media/route-cover.webp",
  "/private/route-cover.webp",
  "/api/users",
  "/media/route-cover.webp?token=secret",
  "/media/../route-cover.webp",
  "/media/%2e%2e/route-cover.webp",
  "/media/file.pdf",
  "/images/../route-cover.webp",
  "/images/map-preview.svg?token=secret",
  "/arbitrary/map-preview.svg",
  DEFAULT_SITE_URL.replace("https://","https://user:secret@")+"/media/route-cover.webp",
  DEFAULT_SITE_URL+"/media/../media/route-cover.webp",
  "javascript:alert(1)"
 ];
 for(const coverUrl of rejected){
  for(const slug of ["not-a-pilot",pilot]){
   const source=routeCardCoverSource("route",slug,coverUrl);
   assert.equal(source.url,undefined,coverUrl);assert.equal(source.unrecognizedLegacy,true,coverUrl);
   const route=from({slug,coverUrl});assert.equal(route.coverImage,coverUrl);
   assert.equal(ExperienceCard({experience:routeToExperience(route)}).props.media,undefined,coverUrl);
   const output=RelatedRouteArtwork({route});
   assert(!first(output,"src",coverUrl),coverUrl);
   assert(first(output,"data-home-media",slug===pilot?"route-map":"type"),coverUrl);
   assert.equal(Boolean(first(output,"src","/map-assets/r1/street-base.webp")),slug===pilot,coverUrl);
  }
 }
 const related=RouteVisualCard({route:from({cover:media})});
 assert(first(related,"href","/map/test-route"));
 assert(walk(related).some(x=>String(props(x).href??"").includes("sourceBlock=route-card")));
});
test("valid managed and known approved sources survive; only the exact static map placeholder is symbolic",()=>{
 for(const alias of [url,"/media/route-cover.webp",DEFAULT_SITE_URL+"/media/route-cover.webp"]){
  const source=routeCardCoverSource("route",pilot,alias);
  assert.equal(source.url,url);assert.equal(source.unrecognizedLegacy,false);assert.equal(source.automaticMap,false);
  const output=RelatedRouteArtwork({route:from({slug:pilot,coverUrl:alias})});
  assert(first(output,"src",url));assert(!first(output,"src","/map-assets/r1/street-base.webp"));
 }
 for(const source of ["/media/native-map-preview.svg","/media/map-preview.svg.webp","/media/map-preview.svg"]){
  const chosen=routeCardCoverSource("route",pilot,source);
  assert.equal(chosen.url,source.replace("/media/","/api/media/file/"));
  assert.equal(chosen.automaticMap,false);
 }
 assert.equal(routeCardCoverSource("route",pilot,"/images/map-preview.svg").automaticMap,true);
 assert.equal(routeCardCoverSource("route","irkutsk-first-morning","/images/map-preview.svg").approvedVisual?.src,"/media/irkutsk-ornate-building-ilya-kiselev-800x600.webp");
 assert.equal(routeCardCoverSource("route","irkutsk-first-morning","/arbitrary/map-preview.svg").approvedVisual,undefined);
 assert.equal(routeCardCoverSource("route","not-a-pilot","/images/article-wooden.svg").url,"/images/article-wooden.svg");
});
test("admin native preview shares source admission and matches exact file identity even for staff-only uploads",()=>{
 const preview=routeNativeCoverPreview({...media,visibility:"private"},7);
 assert.deepEqual(preview,{id:7,url,visibility:"private",width:800,height:600});
 for(const alias of [url,DEFAULT_SITE_URL+"/media/route-cover.webp"])assert.equal(routeNativeCoverPreview({...media,url:alias},7)?.url,url);
 for(const invalid of ["https://example.invalid/media/route-cover.webp","/private/route-cover.webp","/api/users","/media/route-cover.webp?secret=x","/media/../route-cover.webp","/images/map-preview.svg","/media/file.pdf"]){
  assert.equal(routeNativeCoverPreview({...media,url:invalid},7),undefined,invalid);
 }
 assert.equal(routeNativeCoverPreview({...media,filename:"other.webp"},7),undefined);
 assert.equal(routeNativeCoverPreview({...media,mimeType:"application/pdf"},7),undefined);
 assert.equal(routeNativeCoverPreview({...media},8),undefined);
 assert.equal(routeNativeCoverPreview({...media},0),undefined);
});
test("admin reads legacy source but does not request arbitrary URL or infer crop rights; 16:9 portrait preview and explicit crop remain distinct",()=>{
 const editor=readFileSync("payload/components/CardPresentationField.tsx","utf8");
 assert.match(editor,/fields\.coverUrl\?\.value/);assert.match(editor,/routeCardCoverSource\(kind,routeSlug/);
 assert.match(editor,/data-route-legacy-cover-source/);
 assert.match(editor,/data-route-unrecognized-cover-source/);
 assert.match(editor,/routeNativeCoverPreview\(await response.json\(\),mediaId\)/);
 assert.match(editor,/data-route-approved-cover-preview/);
 assert.match(editor,/data-route-auto-cover-preview/);
 assert.match(editor,/defaultPortrait/);
 assert.match(editor,/style=\{cardFrameImageStyle\(active\)\}/);
 assert.match(editor,/objectFit:'contain'/);
 assert.match(editor,/fetch\(\x60\/api\/media\/\$\{mediaId\}\?depth=0\x60/);
 assert.doesNotMatch(editor,/fetch\(routeSource/);
});

test("related credit is a narrow existing server projection, not a server import in the client",()=>{
 const related=readFileSync("components/visual/route-visual-card.tsx","utf8");
 assert.doesNotMatch(related,/from ["']@\/lib\/experiences["']/);
 const page=readFileSync("app/(site)/map/[slug]/page.tsx","utf8");
 assert.match(page,/const \{coverAlt,coverCredit\}=routeToExperience\(r\)/);
 const route=from({cover:media});
 const coverCredit={author:"Photographer",source:"https://example.invalid/photo",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/"};
 const output=RelatedRouteArtwork({route,coverCredit});
 const credit=first(output,"author","Photographer");assert(credit);
 const imageLink=first(output,"href","/map/test-route");assert(imageLink);
 assert(!first(props(imageLink).children as React.ReactNode,"author","Photographer"));
});

test("normalized local licensed aliases retain exact original attribution, all ambiguous or foreign spellings fail closed",()=>{
 const filename="irkutsk-130-quarter.webp";
 const exact=licensedCardCover("/media/"+filename);assert(exact);
 assert.equal(exact.author,"Putnik.m54");assert.equal(exact.license,"CC BY-SA 4.0");
 // The legacy detail renderer still uses its existing source decision: this
 // card-only repair must not remove the credit from an image it may render.
 assert.deepEqual(licensedCover("/media/"+filename+"?detail=legacy"),exact);
 const route=from({coverUrl:DEFAULT_SITE_URL+"/media/"+filename});
 assert.deepEqual(routeToExperience(route).coverCredit,exact);
 for(const alias of ["/api/media/file/"+filename,DEFAULT_SITE_URL+"/media/"+filename,DEFAULT_SITE_URL+"/api/media/file/"+filename,"/media/irkutsk-130-quarter-800x600.webp",DEFAULT_SITE_URL+"/media/irkutsk-130-quarter-800x600.webp"]){
  assert.deepEqual(licensedCardCover(alias),exact,alias);
 }
 for(const source of [
  "https://example.invalid/media/"+filename,
  "//example.invalid/media/"+filename,
  "/private/"+filename,
  "/images/"+filename,
  "/media/"+filename+"?token=secret",
  "/media/"+filename+"?",
  DEFAULT_SITE_URL+"/media/"+filename+"#",
  DEFAULT_SITE_URL+"/media/"+filename+"?x=1",
  DEFAULT_SITE_URL.replace("https://","https://user:secret@")+"/media/"+filename,
  "/media/../media/"+filename,
  DEFAULT_SITE_URL+"/media/.%2e/media/"+filename,
  DEFAULT_SITE_URL+"/media/%2e./media/"+filename,
  DEFAULT_SITE_URL+"/media/%2E%2e/media/"+filename,
  "/media/not-listed-800x600.webp"
 ])assert.equal(licensedCardCover(source),undefined,source);
 for(const segment of [".%2e","%2e.","%2E%2e",".",".."]){
  const source=DEFAULT_SITE_URL+"/media/"+segment+"/media/"+filename;
  assert.equal(routeCardCoverSource("route","test-route",source).url,undefined,source);
 }
});
