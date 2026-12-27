import assert from "node:assert/strict";
import test from "node:test";
import {layoutLandmarks,landmarkMapHref,LANDMARK_VIEW} from "../lib/route-geometry/landmark-scheme";
import type {RoutePoint} from "../lib/data/routes";
const p=(order:number,lat:number,lng:number):RoutePoint=>({id:String(order),title:"Stop "+order,order,coordinates:{lat,lng},description:"",whatToNotice:""});
test("relative positions reflect latitude/longitude and order, no invalid origin",()=>{
 const a=layoutLandmarks([p(3,52.29,104.30),p(1,52.28,104.30),p(2,52.28,104.29),p(4,0,0),p(5,91,104)]);
 assert.deepEqual(a.map(x=>x.point.order),[1,2,3]);assert(a[2].y<a[0].y);assert(a[1].x<a[0].x);assert.equal(a[0].x,a[2].x);
 assert(a.every(x=>x.x>=0&&x.x<=LANDMARK_VIEW.width&&x.y>=0&&x.y<=LANDMARK_VIEW.height));
});
test("coincident coordinates preserve exact dots and move labels only",()=>{
 const a=layoutLandmarks(Array.from({length:9},(_,i)=>p(i+1,52.28,104.30)));
 assert.equal(a.length,9);assert(a.every(x=>x.x===a[0].x&&x.y===a[0].y));const labels=a.flatMap(x=>x.label?[x.label]:[]);assert.equal(labels.length,9);assert(labels.every((l,i)=>labels.every((m,j)=>i===j||Math.hypot(l.x-m.x,l.y-m.y)>=26)));
});
test("map link uses real coordinate and excludes invalid inputs",()=>{
 const url=new URL(landmarkMapHref(p(1,52.2876492,104.3048253))!);assert.equal(url.protocol,"https:");assert.equal(url.hostname,"yandex.ru");assert.equal(url.pathname,"/maps/");assert.equal(url.searchParams.get("pt"),"104.3048253,52.2876492");assert.equal(url.searchParams.get("z"),"18");assert.equal(url.searchParams.get("l"),"map");
 assert.equal(landmarkMapHref(p(1,0,0)),null);assert.equal(landmarkMapHref(p(1,NaN,1)),null);assert.deepEqual(layoutLandmarks([]),[]);
});
