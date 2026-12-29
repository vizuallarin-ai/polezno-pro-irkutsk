import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import type {Route,RoutePoint} from "../lib/data/routes";
import {buildRouteOfflineSheet} from "../lib/route-offline-sheet";
import {OfflineRouteDownload} from "../components/routes/offline-route-download";
import {attachR1PassportStamps} from "../lib/route-passport-stamps";
import {payloadRouteToRoute,payloadRouteToRouteDocument} from "../lib/payload-route-adapter";
import {redactRoutePoints} from "../payload/hooks/route-point-privacy";

const body="Точный текст -  двойной пробел.\n\nОригинал автора.  ";
const point=(order:number,patch:Partial<RoutePoint>={}):RoutePoint=>({
 id:"native-"+order,order,title:"Остановка "+order,description:body,descriptionVerbatim:true,
 whatToNotice:"Сохранить исходный ориентир.",coordinates:{lat:52.28+order/1000,lng:104.29+order/1000},...patch,
});
const route=(points:RoutePoint[],patch:Partial<Route>={}):Route=>({
 id:"42",slug:"walking-test",title:"Самостоятельная прогулка",description:"Кратко",fullDescription:"Утверждённое введение",
 format:"walking",mapCategory:"history",type:"free",duration:90,distance:0,pointsCount:points.length,atlasSourceComplete:true,offlineSourceComplete:true,
 difficulty:"easy",tags:[],filters:[],routeLine:[],points,isSelfGuided:true,...patch,
});
test("complete sheet preserves order, exact body, editorial and native coordinates; no inferred line",()=>{
 const r=route([point(2,{editorialNote:"Редакционное уточнение",editorialNoteSource:"https://example.invalid/source"}),point(1,{time:"10 минут"})]);
 const before=structuredClone(r);const sheet=buildRouteOfflineSheet(r,true);
 assert(sheet);assert.deepEqual(r,before);assert.equal(sheet.filename,"irkutsk-walking-test.txt");
 assert(sheet.text.indexOf("1. Остановка 1")<sheet.text.indexOf("2. Остановка 2"));
 assert(sheet.text.includes(body));assert(sheet.text.includes("Координаты остановки (широта, долгота): "+r.points[1].coordinates.lat+", "+r.points[1].coordinates.lng));
 assert(sheet.text.includes("Время на остановке: 10 минут"));assert(sheet.text.includes("Примечание редакции:\nРедакционное уточнение"));
 assert(sheet.text.includes("Источник примечания: https://example.invalid/source"));assert(sheet.text.includes("не проверенная пешеходная навигация"));
 assert(!sheet.text.includes("Печать в Паспорте путешественника -"));assert(!sheet.text.includes("routeLine"));
});
test("stamps only from existing exact published R1 partner projection and withdrawn conditions disappear",()=>{
 const r=route([
 point(1,{id:"6b2e334454dca2abc31bfbd7",title:"Дом-музей Волконских",coordinates:{lat:52.2876492,lng:104.3048253},whatToNotice:"На месте музей."}),
 point(2,{id:"6b2e334454dca2abc31bfbd9",title:"Дом-музей Трубецких",coordinates:{lat:52.2889011,lng:104.3019807}}),
 ],{id:"2",slug:"sekrety-karla-marksa-chast-1"});
 const conditions="Печать Дома Волконских\nУсловия получения печати: прийти в музей и поставить печать на кассе. Условия в паспорте путешественника.";
 const catalog=[{id:"3",name:"Дом Волконских",status:"published",address:"Иркутск, пер. Волконского, 10",stampConditions:conditions}];
 const matched=attachR1PassportStamps(r,catalog);assert(matched.points[0].passportStamp);
 const sheet=buildRouteOfflineSheet(matched,true);assert(sheet?.text.includes(conditions));assert(sheet?.text.includes("Печать в Паспорте путешественника - Дом Волконских")); assert(!sheet?.text.includes("Печать в паспорте путешественника -"));
 const withdrawn=attachR1PassportStamps(matched,[{...catalog[0],status:"hidden"}]);const next=buildRouteOfflineSheet(withdrawn,true);
 assert(next&&!next.text.includes(conditions));assert(!next.text.includes("Печать в Паспорте путешественника -"));
});
test("published native authority and explicit free self-guided complete data are mandatory",()=>{
 const r=route([point(1),point(2)]);
 assert.equal(buildRouteOfflineSheet(r,false),null);
 for(const patch of [{id:"demo"},{type:"paid" as const},{isSelfGuided:false},{isSelfGuided:undefined},{atlasSourceComplete:false},{atlasSourceComplete:undefined},{offlineSourceComplete:false},{offlineSourceComplete:undefined},{pointsCount:3},{slug:"../file"},{title:""}]){
  assert.equal(buildRouteOfflineSheet({...r,...patch},true),null,JSON.stringify(patch));
 }
 assert.equal(buildRouteOfflineSheet(route([point(1)]),true),null);
 assert.equal(buildRouteOfflineSheet(route(Array.from({length:13},(_,i)=>point(i+1))),true),null);
});
test("invalid, duplicate and incomplete stops, unexpected stamps and oversized/control content fail closed",()=>{
 for(const patch of [
  {id:"native-1"},{id:"point-2"},{id:""},{order:1},{order:0},{title:" "},{coordinates:{lat:0,lng:0}},
  {coordinates:{lat:NaN,lng:105}},{coordinates:{lat:91,lng:105}},{description:"x\u0000y"},{description:"я".repeat(150000)},
  {passportStamp:{partnerId:"1",partnerName:"Unexpected",stampConditions:"Unproven"}}
 ]) assert.equal(buildRouteOfflineSheet(route([point(1),point(2,patch)]),true),null);
 assert.equal(buildRouteOfflineSheet(route([point(1),point(2)],{fullDescription:"я".repeat(150000)}),true),null);
 const legal=buildRouteOfflineSheet(route([point(1),point(2)],{slug:"маршрут"}),true);
 assert(legal&&legal.filename==="irkutsk-route-42.txt");
});
test("native anonymous privacy redaction and public projection precede export; no private stop or relation",()=>{
 const native=(n:number,patch={})=>({id:"row-"+n,title:"Остановка "+n,order:n,description:"Точный открытый текст "+n,
 descriptionVerbatim:true,whatToNotice:"",lat:52.28+n/1000,lng:104.29+n/1000,published:true,...patch});
 const raw={id:42,slug:"walking-test",title:"Прогулка",description:"Кратко",fullDescription:"Введение",
 status:"published",type:"free",format:"walking",isSelfGuided:true,pointsCount:3,
 routePoints:[native(1),native(2),native(3,{published:false,title:"PRIVATE-ROW",description:"PRIVATE-BODY",lat:4,lng:5})]};
 const view=payloadRouteToRoute(payloadRouteToRouteDocument(redactRoutePoints(raw)));
 assert.equal(view.atlasSourceComplete,true);assert.equal(view.offlineSourceComplete,true);assert.equal(view.pointsCount,2);
 for(const patch of [{type:undefined},{type:"paid"},{status:"draft"}]){
  const notExplicit=payloadRouteToRoute(payloadRouteToRouteDocument(redactRoutePoints({...raw,...patch})));
  assert.equal(notExplicit.offlineSourceComplete,false);assert.equal(buildRouteOfflineSheet(notExplicit,true),null);
 }
 const sheet=buildRouteOfflineSheet(view,true);assert(sheet);assert(!sheet.text.includes("PRIVATE"));assert(!sheet.text.includes("Координаты остановки (широта, долгота): 4, 5"));
});
test("the optional action has visible accessible text, no fake stored-file confirmation",()=>{
 const sheet=buildRouteOfflineSheet(route([point(1),point(2)]),true);assert(sheet);
 const markup=renderToStaticMarkup(createElement(OfflineRouteDownload,{sheet}));
 assert.match(markup,/data-route-offline-download/u);assert.match(markup,/type="button"/u);assert.match(markup,/Скачать маршрут офлайн/u);
 assert.doesNotMatch(markup,/Файл подготовлен/u);assert.equal(renderToStaticMarkup(createElement(OfflineRouteDownload,{sheet:null})),"");
});
test("existing public and My route details share one explicit download action; no storage or network side effect",()=>{
 const source=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const client=source("components/routes/offline-route-download.tsx");
 assert.match(client,/URL.createObjectURL\(new Blob/u);assert.match(client,/link.download = sheet.filename/u);
 assert.match(client,/URL.revokeObjectURL/u);assert.doesNotMatch(client,/\b(?:fetch|XMLHttpRequest|navigator|localStorage|sessionStorage|caches|indexedDB)\b/u);
 assert.match(source("components/routes/route-detail-client.tsx"),/buildRouteOfflineSheet\(route, savePublicRoute\)/u);
 assert.match(source("app/(traveler)/my/routes/[slug]/page.tsx"),/buildRouteOfflineSheet\(route,true\)/u);
});
