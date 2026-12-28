import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import React from "react";
import "./register-css-module-stub.mjs";
import {publicHref,travelerHref,isCatalogSlug,parseCatalog} from "../lib/traveler/guest";
import type {FreshCard} from "../lib/home-freshness/policy";
import type {PublicPlace} from "../lib/route-place-source";
Object.assign(globalThis,{React});
const {FreshnessCard}=await import("../components/home/home-freshness");
const {PlaceDirectoryCardView}=await import("../components/places/place-directory-card");
const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("saved ids and exact public wire stay the same; only native detail destination changes",()=>{
 for(const item of [{kind:"place" as const,id:"1",slug:"qa-place",title:"Место"},{kind:"route" as const,id:"1",slug:"qa-route",title:"Маршрут"}]){
  assert.equal(publicHref(item),(item.kind==="place"?"/places/":"/map/")+item.slug);
  assert.equal(travelerHref(item),(item.kind==="place"?"/my/places/":"/my/routes/")+item.slug);
 }
 const saved=read("components/traveler/guest-saved.tsx"),main=read("app/(traveler)/my/page.tsx");
 for(const source of [saved,main]){assert.match(source,/href="\/my\/places"/);assert.match(source,/href="\/my\/routes"/);}
 assert.match(saved,/href=\{travelerHref\(item\)\}/);
});
test("app route cards open native details; website cards retain the original href",()=>{
 const route={kind:"route",key:"route:1",title:"Маршрут",canonicalHref:"/map/qa-route",date:"2026-12-25T00:00:00Z",dateKind:"published",important:false,summary:"Авторское описание"} as FreshCard;
 const web=FreshnessCard({item:route}),app=FreshnessCard({item:route,siteDisclosure:true});
 assert.equal(web.props.actions.props.href,"/map/qa-route");
 assert.equal(app.props.actions.props.href,"/my/routes/qa-route");
 assert.equal(app.props.actions.props.children,web.props.actions.props.children);
 assert.equal(app.props.summary,web.props.summary);
 const place={id:1,slug:"qa-place",title:"Место",description:"Текст",updatedAt:"2026-12-25T00:00:00Z",createdAt:"2026-12-25T00:00:00Z",photos:[],coordinates:{lat:52.28,lng:104.3}} as PublicPlace;
 const publicCard=PlaceDirectoryCardView({place}),appCard=PlaceDirectoryCardView({place,travelerMode:true});
 assert.equal(publicCard.props.actions.props.href,"/places/qa-place");
 assert.equal(appCard.props.actions.props.href,"/my/places/qa-place");
 assert.equal(publicCard.props.summary,appCard.props.summary);
});
test("native city queries reject incomplete results, keep public readiness and avoid paid map providers",()=>{
 const source=read("lib/traveler/city-directory.ts");
 assert.match(source,/completePublicPlaces\(\)/);assert.match(source,/draft:false,overrideAccess:false/);assert.match(source,/assertCompleteCatalogPage\(result.docs.length,result.totalDocs,result.hasNextPage/);
 assert.match(source,/publicRouteFromRecord/);assert.doesNotMatch(source,/getDemoRoute|allowDemoFallback/);
 const route=read("app/(traveler)/my/routes/[slug]/page.tsx"),place=read("app/(traveler)/my/places/[slug]/page.tsx");
 assert.match(route,/R1RouteExplorer route=\{route\} travelerMode/);assert.match(route,/LandmarkScheme points=\{route.points\}/);assert.match(route,/SaveControl target=\{\{kind:"route"/);assert.doesNotMatch(route,/loadYandexMaps|<RouteMap/);
 assert.match(place,/travelerPlaces\(\)/);assert.match(place,/PlaceDetail slug=\{slug\} travelerMode admittedPlaces=\{admitted\}/);
 const site=read("app/(site)/places/[slug]/page.tsx"),shared=read("components/places/place-detail.tsx");
 assert.match(site,/PlaceDetail slug=\{slug\}/);assert.match(shared,/place.descriptionVerbatim \? place.description : ru\(place.description\)/);assert.match(shared,/place.sourceStory/);assert.match(shared,/travelerHref\(\{kind:"route"/);
});

test("legacy public slugs, exact admitted place projection and app shell remain coherent",()=>{
 const slug="старый_музей";assert(isCatalogSlug(slug));assert.equal(parseCatalog([{kind:"place",id:"1",title:"Музей",slug}])[0].slug,slug);
 assert.equal(travelerHref({kind:"place",slug}),"/my/places/"+encodeURIComponent(slug));
 for(const bad of [".","..","a/b","a?request","a#fragment","a\\b",""])assert(!isCatalogSlug(bad));
 const discovery=read("lib/discovery.ts"),detail=read("components/places/place-detail.tsx"),layout=read("app/(traveler)/layout.tsx"),shell=read("components/traveler/traveler-shell-header.tsx");
 assert.match(discovery,/readDiscoveryForPlaces\(places:PublicPlace\[\], strict=false\)/);assert.match(discovery,/strict\?\{overrideAccess:false,draft:false\}/);assert.match(discovery,/!strict\|\|point.published===true/);
 assert.match(detail,/readDiscoveryForPlaces\(admittedPlaces!,true\)/);assert.match(layout,/getPublicHeadings\(\)/);assert.match(layout,/ManagedHeadingsProvider values=\{headings\}/);
 assert.match(shell,/path!=="\/my"/);assert.match(shell,/href="\/my#saved"/);assert.match(shell,/className=\{"sh-wordmark "\+styles.brand\}/);
 assert.match(read("app/(traveler)/my/not-found.tsx"),/href="\/my#saved"/);
});
test("native route detail retains shared commercial facts and only self-guided format can launch composer",async()=>{
 const {routeToExperience}=await import("../lib/experiences");
 const fixture={id:"1",slug:"qa-route",title:"Тест",description:"Текст",fullDescription:"Текст",format:"walking",mapCategory:"history",type:"paid",price:600,duration:60,distance:1,pointsCount:1,difficulty:"easy",tags:[],filters:[],routeLine:[],points:[],isSelfGuided:false,isGuidedAvailable:true} as import("../lib/data/routes").Route;
 const guided=routeToExperience(fixture);assert.equal(guided.isSelfGuided,false);assert.equal(guided.priceLabel,"от 600 ₽");assert(guided.badges.some(b=>b.label==="С гидом"));assert(!guided.badges.some(b=>b.label==="Самостоятельно"));
 const free=routeToExperience({...fixture,type:"free",price:undefined,isSelfGuided:true,isGuidedAvailable:false});assert.equal(free.priceLabel,"Бесплатно");assert(free.badges.some(b=>b.label==="Самостоятельно"));assert(!free.badges.some(b=>b.label==="С гидом"));
 assert.equal(routeToExperience({...fixture,price:undefined}).priceLabel,"Платный");
 const page=read("app/(traveler)/my/routes/[slug]/page.tsx");assert.match(page,/const selfGuided=experience.isSelfGuided/);assert.match(page,/!selfGuided&&<p role="status">Самостоятельный формат пока недоступен/);assert.match(page,/selfGuided&&route.slug==="sekrety-karla-marksa-chast-1"/);assert.match(page,/experience.priceLabel/);
});
