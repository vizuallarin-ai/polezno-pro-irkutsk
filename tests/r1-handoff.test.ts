import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import type {RoutePoint} from "../lib/data/routes";
import {r1OrderedStops,r1BuildHandoff,r1MoveStop,r1ShareHandoff} from "../lib/route-geometry/r1-handoff";
import {R1RouteHandoff} from "../components/routes/r1-route-handoff";

const point=(i:number):RoutePoint=>({id:String(i),order:i,title:"Stop "+i,coordinates:{lat:52.286+i/10000,lng:104.290+i/10000},description:"",whatToNotice:""});
const points=Array.from({length:9},(_,i)=>point(i+1));
test("native order and nine exact coordinates; both provider axis orders",()=>{
  assert.deepEqual(r1OrderedStops([...points].reverse())?.map(p=>p.id),points.map(p=>p.id));
  const links=r1BuildHandoff(points)!;
  const y=new URL(links.yandex);
  assert.equal(y.hostname,"yandex.ru");assert.equal(y.searchParams.get("mode"),"routes");assert.equal(y.searchParams.get("rtt"),"pd");
  assert.deepEqual(y.searchParams.get("rtext")?.split("~"),points.map(p=>p.coordinates.lat+","+p.coordinates.lng));
  assert.equal(links.gis,"https://2gis.ru/directions/tab/pedestrian/points/"+points.map(p=>p.coordinates.lng+","+p.coordinates.lat).join("|"));
});
test("subset and reordering preserve user order, no automatic optimization",()=>{
  const selected=[points[8],points[1],points[3]];
  assert.deepEqual(new URL(r1BuildHandoff(selected)!.yandex).searchParams.get("rtext")?.split("~"),selected.map(p=>p.coordinates.lat+","+p.coordinates.lng));
  assert.deepEqual(r1MoveStop(["9","2","4"],"2",-1),["2","9","4"]);
  assert.deepEqual(r1MoveStop(["9","2","4"],"9",-1),["9","2","4"]);
  assert.deepEqual(r1MoveStop(["9","2","4"],"missing",1),["9","2","4"]);
  assert(r1BuildHandoff([points[8],points[1]])?.text.startsWith("1. Stop 9\n2. Stop 2"));
});
test("reject invalid selections and route geometry",()=>{
  const malformed=[[],[point(1)],[...points,point(10)],[point(1),point(1)],[point(1),{...point(2),order:1}],
    [point(1),{...point(2),coordinates:{lat:0,lng:0}}],[point(1),{...point(2),coordinates:{lat:NaN,lng:104.3}}],
    [point(1),{...point(2),coordinates:{lat:52.28,lng:104.3}}],[point(1),{...point(2),coordinates:{lat:"52.287" as unknown as number,lng:104.3}}]];
  for(const p of malformed)assert.equal(r1BuildHandoff(p),null);
});
test("share success, cancel never copies, errors fallback and denied manual",async()=>{
  let copied=0;let sent="";
  const text=r1BuildHandoff(points)!.text;
  const copy=async(s:string)=>{copied++;sent=s};
  assert.equal(await r1ShareHandoff(text,{share:async p=>{assert.equal(p.text,text)},copy}),"shared");assert.equal(copied,0);
  assert.equal(await r1ShareHandoff(text,{share:async()=>{throw {name:"AbortError"}},copy}),"canceled");assert.equal(copied,0);
  assert.equal(await r1ShareHandoff(text,{share:async()=>{throw Error("unsupported")},copy}),"copied");assert.equal(copied,1);assert.equal(sent,text);
  assert.equal(await r1ShareHandoff(text,{copy:async()=>{throw Error("denied")}}),"manual");
  assert.equal(await r1ShareHandoff(text,{}),"manual");
});
test("SSR initial panel collapsed, native links exact, no car or geo, fallback sections and accessibility present",()=>{
  const html=renderToStaticMarkup(createElement(R1RouteHandoff,{points}));
  assert.match(html,/aria-expanded="false"/u);assert.match(html,/<section[^>]*hidden=""/u);
  const links=r1BuildHandoff(points)!;
  assert(html.includes(links.yandex.replaceAll("&","&amp;")));assert(html.includes(links.gis));
  assert.equal((html.match(/type="checkbox"/g)||[]).length,9);
  assert.match(html,/Пешком/u);assert.match(html,/Полный маршрут в 2ГИС пока не подтверждён/u);
  assert.match(html,/<details[^>]*data-r1-handoff-options="true"/u);assert.match(html,/<details[^>]*data-r1-handoff-segments="true"/u);assert.doesNotMatch(html,/Моё местоположение|На автомобиле/u);
  assert.equal(renderToStaticMarkup(createElement(R1RouteHandoff,{points:[point(1)]})),"");
});

test("compact chooser immediately exposes both exact providers, hides customization and segment fallback",()=>{
  const html=renderToStaticMarkup(createElement(R1RouteHandoff,{points,embeddedOpen:true}));
  const primary=html.indexOf("data-r1-handoff-providers"),settings=html.indexOf("data-r1-handoff-options"),fallback=html.indexOf("data-r1-handoff-segments");
  assert(primary>=0&&primary<settings&&settings<fallback);
  assert.match(html,/data-r1-handoff-yandex[^>]*aria-label="Открыть в Яндекс Картах \(новая вкладка\)"/u);
  assert.match(html,/data-r1-handoff-gis[^>]*aria-label="Открыть в 2ГИС \(новая вкладка\)"/u);
  assert.doesNotMatch(html,/<details[^>]*\sopen/u);
  assert.doesNotMatch(html,/↗/u);
  assert.match(html,/9 из 9 остановок · авторский порядок/u);
  assert.match(html,/Если не открылся весь маршрут/u);
});
