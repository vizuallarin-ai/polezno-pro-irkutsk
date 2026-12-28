import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import "./register-css-module-stub.mjs";
import {renderToStaticMarkup} from "react-dom/server";
import type {ExperienceItem} from "../lib/data/experiences";
Object.assign(globalThis,{React});
const {ExperienceCard}=await import("../components/experiences/experience-card");
const {EditorialCard,EditorialCardAction}=await import("../components/visual/editorial-card");
const view=(props:unknown)=>renderToStaticMarkup(props as React.ReactNode).replace(/\u00a0/gu," ");
const base:ExperienceItem={id:"excursion-2",kind:"excursion",slug:"actual-night",title:"Вечерняя прогулка",description:"Настоящее описание экскурсии.",href:"/excursions/actual-night?filter=guided&q=город",cover:"/api/media/file/cover.webp",coverAlt:"Фото города",durationLabel:"2 ч 30 мин",priceLabel:"4500 ₽ / группа",additionalFee:{amount:500,after:5},groupSize:"до 5 человек",badges:[{label:"Пешая",variant:"outline"}],filters:["guided"],hasGeo:false,isSelfGuided:false,isGuidedAvailable:true,isCorporateAvailable:true,excursionSlug:"actual-night",bookingCta:"Обсудить экскурсию",recommended:true,coverCredit:{author:"Автор",source:"https://commons.wikimedia.org/wiki/File:Cover.jpg",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",title:"Cover",modification:"Resized and encoded as WebP."}};
test("catalogue uses the shared renderer while preserving facts, recommendation and native CTA destinations",()=>{
 const el=ExperienceCard({experience:base});assert.equal(el.type,EditorialCard);const p=el.props;
 assert.equal(p.kind,"excursion");assert.equal(p.headingLevel,2);assert.equal(p.title.props.href,base.href);
 assert.match(view(p.meta),/Рекомендуем/);
 const summary=view(p.summary),facts=view(p.facts);
 assert.match(summary,/Настоящее описание экскурсии/);
 for(const value of ["2 ч 30 мин","Пешая","до 5 человек","С Алёной","Для компании","4500 ₽","Сверх группы из 5 чел","500 ₽"])assert(facts.includes(value),value);
 assert.deepEqual(p.media,{url:"/api/media/file/cover.webp",alt:"Фото города"});
 assert.equal(p.credit.props.author,"Автор");assert.equal(p.credit.props.sourceUrl,base.coverCredit!.source);assert.equal(p.credit.props.license,"CC BY 4.0");assert.equal(p.credit.props.modification,"Resized and encoded as WebP.");
 const actions=React.Children.toArray(p.actions.props.children).filter(React.isValidElement) as React.ReactElement<{href:string;children:string}>[];
 assert(actions.every(x=>x.type===EditorialCardAction));assert.equal(actions[0].props.href,base.href);
 assert.equal(actions[1].props.children,"Обсудить экскурсию");assert.equal(actions[1].props.href,"/contact?intent=excursion&productType=excursion&slug=actual-night&sourceBlock=experience-card#lead-form");
});
test("self-guided route without guide omits booking action and source placeholders do not emit a fake cover",()=>{
 const route={...base,kind:"route",id:"route-9",slug:"unknown-route",href:"/map/unknown-route?filter=self-guided",routeSlug:"unknown-route",excursionSlug:undefined,cover:"/images/map-preview.svg",coverAlt:undefined,coverCredit:undefined,durationLabel:undefined,duration:90,distance:3,pointsCount:8,priceLabel:"Бесплатно",additionalFee:undefined,groupSize:undefined,isSelfGuided:true,isGuidedAvailable:false,isCorporateAvailable:false,recommended:false} satisfies ExperienceItem;
 const el=ExperienceCard({experience:route,headingLevel:3});const p=el.props;
 assert.equal(p.kind,"route");assert.equal(p.headingLevel,3);assert.equal(p.media,undefined);assert.equal(p.credit,undefined);
 assert(!view(p.meta).includes("Рекомендуем"));const facts=view(p.facts);for(const value of ["1 ч 30 мин","3 км","8 точек","Самостоятельно","Бесплатно"])assert(facts.includes(value),value);
 const actions=React.Children.toArray(p.actions.props.children);assert.equal(actions.length,1);
 assert.equal((actions[0] as React.ReactElement<{href:string}>).props.href,route.href);
});
test("invalid external cover cannot carry credit into a type placeholder",()=>{
 const el=ExperienceCard({experience:{...base,cover:"https://evil.example/private.jpg"}});assert.equal(el.props.media,undefined);assert.equal(el.props.credit,undefined);
});

test("native public portrait metadata survives both actual catalog adapters and shared renderer",async()=>{
 const {payloadRouteToRoute,payloadRouteToRouteDocument}=await import("../lib/payload-route-adapter");
 const {mapExcursionDoc}=await import("../lib/excursions");
 const {routeToExperience,excursionToExperience}=await import("../lib/experiences");
 const cover={id:7,url:"/media/portrait.webp",filename:"portrait.webp",visibility:"public",mimeType:"image/webp",width:720,height:1080,alt:"Public alt",caption:"Public caption",privateField:"secret"};
 const raw={id:1,slug:"actual",title:"Actual",description:"Description",shortDescription:"Description",status:"published",cover};
 const expected={id:7,url:"/api/media/file/portrait.webp",width:720,height:1080,alt:"Public alt",caption:"Public caption"};
 const route=routeToExperience(payloadRouteToRoute(payloadRouteToRouteDocument(raw)));
 const excursion=excursionToExperience(mapExcursionDoc(raw));
 for(const experience of [route,excursion]){
  assert.deepEqual(experience.coverMedia,expected);
  assert.deepEqual(ExperienceCard({experience}).props.media,expected);
  const different=ExperienceCard({experience:{...experience,cover:"/images/map-other.webp"}}).props.media;
  assert.equal(different?.width,undefined);assert.equal(different?.caption,undefined);
 }
 const restricted={...raw,cover:{...cover,visibility:"private"}};
 assert.equal(payloadRouteToRoute(payloadRouteToRouteDocument(restricted)).coverMedia,undefined);
 assert.equal(mapExcursionDoc(restricted).coverMedia,undefined);
});

test("route and excursion crop reaches the shared visual card, never text-led or article types",async()=>{
 const {payloadRouteToRoute,payloadRouteToRouteDocument}=await import("../lib/payload-route-adapter");
 const {routeToExperience,excursionToExperience}=await import("../lib/experiences");
 const {mapExcursionDoc}=await import("../lib/excursions");
 const cover={id:7,url:"/media/portrait.webp",filename:"portrait.webp",visibility:"public",mimeType:"image/webp",width:720,height:1080,alt:"Public alt",caption:"Caption"};
 const presentation={v:1 as const,mediaId:7,desktop:{fit:"cover" as const,x:20,y:80,zoom:1.75},mobile:{fit:"contain" as const}};
 const route=routeToExperience(payloadRouteToRoute(payloadRouteToRouteDocument({id:1,slug:"actual",title:"Actual",description:"Description",status:"published",cover,cardPresentation:presentation})));
 assert.deepEqual(route.coverMedia?.presentation,presentation);
 const el=ExperienceCard({experience:route}); const nativeImages=(node:React.ReactNode):React.ReactNode=>{if(Array.isArray(node))return node.map(nativeImages);if(!React.isValidElement(node))return node;const props=node.props as {src?:string;alt?:string;width?:number;height?:number;children?:React.ReactNode};if(typeof node.type==="object"&&typeof props.src==="string"&&typeof props.alt==="string")return React.createElement("img",{src:props.src,alt:props.alt,width:props.width,height:props.height});return React.cloneElement(node as React.ReactElement<{children?:React.ReactNode}>,{},nativeImages(props.children));}; const render=(kind:"route"|"excursion"|"article"|"event"|"press",media:typeof el.props.media)=>renderToStaticMarkup(nativeImages(EditorialCard({kind,label:"Card",title:"Card",media,actions:null})));const html=render("route",el.props.media);assert(html.includes('data-card-presentation="true"'));assert(html.includes('--card-fit-d:cover'));assert(html.includes('--card-fit-m:contain'));assert(!html.includes('data-home-media="portrait"'));
 const excursion=excursionToExperience(mapExcursionDoc({id:2,slug:"actual-excursion",title:"Actual excursion",shortDescription:"Description",status:"published",cover,cardPresentation:presentation}));
 assert.deepEqual(excursion.coverMedia?.presentation,presentation);
 const excursionMedia=ExperienceCard({experience:excursion}).props.media;
 assert.deepEqual(excursionMedia?.presentation,presentation);
 const tourHtml=render("excursion",excursionMedia);
 assert(tourHtml.includes('data-card-presentation="true"'));assert(tourHtml.includes('--card-fit-d:cover'));assert(tourHtml.includes('--card-fit-m:contain'));assert(!tourHtml.includes('data-home-media="portrait"'));
 for(const kind of ["article","event","press"] as const)assert(!render(kind,el.props.media).includes('data-card-presentation="true"'));
 assert(!render("excursion",{...excursionMedia,id:8}).includes('data-card-presentation="true"'));
 assert.equal(mapExcursionDoc({id:3,slug:"private-excursion",title:"Private",shortDescription:"Description",status:"published",cover:{...cover,visibility:"private"},cardPresentation:presentation}).coverMedia,undefined);
 assert(!render("route",{...el.props.media,id:8}).includes('data-card-presentation="true"'));
});
test("only the exact R1 route uses the licensed map preview when no public cover exists",()=>{
 const slug="sekrety-karla-marksa-chast-1";
 const route={...base,kind:"route",slug,href:"/map/"+slug,routeSlug:slug,cover:"/images/map-preview.svg",coverCredit:undefined} satisfies ExperienceItem;
 const element=ExperienceCard({experience:route});
 assert.equal(element.props.routeSlug,slug);assert.equal(element.props.media,undefined);
 const walk=(node:React.ReactNode):React.ReactElement[]=>React.Children.toArray(node).flatMap(n=>React.isValidElement(n)?[n,...walk((n.props as {children?:React.ReactNode}).children)]:[]);
 const render=(kind:"route"|"article"="route",routeSlug=slug,media?:{url:string})=>walk(EditorialCard({kind,label:"Card",title:"Card",routeSlug,media,actions:null}));
 const props=(x:React.ReactElement)=>x.props as {src?:string;href?:string;[key:string]:unknown};
 const path="/map-assets/r1/street-base.webp";
 const containsMap=(nodes:React.ReactElement[])=>nodes.some(x=>props(x).src===path);
 const actual=render();assert(containsMap(actual));
 assert.match(String(props(actual.find(x=>props(x).src===path)! ).className),/\bfilledImage\b/);
 assert(actual.some(x=>props(x).href==="https://www.openstreetmap.org/copyright"));
 assert(actual.some(x=>props(x)["data-home-media"]==="route-map"));
 assert(!containsMap(render("route","unrelated-route")));
 assert(!containsMap(render("article")));
 const native=render("route",slug,{url:"/api/media/file/cover.webp"});
 assert(!containsMap(native));assert(native.some(x=>props(x).src==="/api/media/file/cover.webp"));
});
