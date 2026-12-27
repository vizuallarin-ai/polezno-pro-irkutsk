import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RoutePointsList } from "../components/routes/route-points-list";
import { landmarkMapHref } from "../lib/route-geometry/landmark-scheme";
import type { RoutePoint } from "../lib/data/routes";

const point=(order:number,lat:number,lng:number):RoutePoint=>({
  id:String(order),title:"Stop "+order,order,coordinates:{lat,lng},description:"",whatToNotice:"",
});
test("valid route stop retains exact external href/new-tab announcement as a shared secondary action",()=>{
  const p=point(1,52.2876492,104.3048253);
  const html=renderToStaticMarkup(createElement(RoutePointsList,{points:[p,point(2,0,0)]}));
  const href=landmarkMapHref(p)!.replaceAll("&","&amp;");
  assert(html.includes('href="'+href+'"'));
  const link=html.match(/<a\s[^>]*data-route-stop-map[^>]*>[\s\S]*?<\/a>/u)?.[0]??"";
  assert.match(link,/target="_blank"/u);
  assert.match(link,/rel="noopener noreferrer"/u);
  assert.match(link,/aria-label="Открыть в Яндекс.Картах: Stop 1 \(новая вкладка\)"/u);
  assert.match(link,/class="[^"]*sh-button sh-button--secondary[^"]*min-h-\[44px\][^"]*no-underline"/u);
  assert.match(link,/>Яндекс.Карты <span class="sr-only"> \(новая вкладка\)<\/span>/u);
  assert.equal((html.match(/data-route-stop-map/g)||[]).length,1);
});
test("selectable route stop keeps map link outside its point-selection button",()=>{
  const html=renderToStaticMarkup(createElement(RoutePointsList,{points:[point(1,52.29,104.3)],onPointSelect:()=>{}}));
  assert.match(html,/<button[\s\S]*?<\/button><a[^>]*data-route-stop-map/u);
  assert.doesNotMatch(html,/<button[^>]*>[\s\S]*?<a[^>]*data-route-stop-map[\s\S]*?<\/button>/u);
});