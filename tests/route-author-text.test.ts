import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RoutePointsList } from "../components/routes/route-points-list";
import assert from "node:assert/strict";
import { payloadRouteToRoute, payloadRouteToRouteDocument } from "../lib/payload-route-adapter";
import { formatRussianText } from "../lib/typography/russian";
import { redactRoutePoints } from "../payload/hooks/route-point-privacy";

const source = "В городе — два  пробела. Она указал. Колыгиной..\n\nПервый иркутский ЗАГС!\nВ этом доме ";
const note = "По местному рассказу — дата не установлена.";
const point = (id:string, order:number, extra:Record<string,unknown>={}) => ({
  id, order, title:"В городе — музей", description:source, lat:52.28 + order/1000,
  lng:104.28 + order/1000, whatToNotice:"В доме — окно.", published:true, ...extra
});
const route = (points:ReturnType<typeof point>[]) => ({
  id:20, slug:"synthetic", title:"В городе — маршрут", description:"В городе — новости",
  routePoints:points, status:"published", routeGeometry:{activeSource:"none",showRouteLine:false},
});
test("field-only opt-in preserves exact Unicode, whitespace and typo; editorial and other points remain formatted", () => {
  const r = route([point("b",2),point("a",1,{descriptionVerbatim:true,editorialNote:note,editorialNoteSource:"https://example.invalid/note"}),point("hidden",3,{published:false,descriptionVerbatim:true,editorialNote:"SECRET"})]);
  const before = structuredClone(r);
  const view = payloadRouteToRoute(payloadRouteToRouteDocument(r));
  assert.deepEqual(r,before);
  assert.deepEqual(view.points.map(p=>p.id),["a","b"]);
  assert.deepEqual(view.points[0].coordinates,{lat:r.routePoints[1].lat,lng:r.routePoints[1].lng});
  assert.equal(view.points[0].description,source);
  assert.equal(view.points[0].descriptionVerbatim,true);
  assert.notEqual(formatRussianText(source),source);
  assert.equal(view.points[0].title,formatRussianText(r.routePoints[1].title));
  assert.equal(view.points[0].whatToNotice,formatRussianText(r.routePoints[1].whatToNotice));
  assert.equal(view.points[0].editorialNote,formatRussianText(note));
  assert.equal(view.points[0].editorialNoteSource,"https://example.invalid/note");
  assert.ok(!view.points[0].description.includes(note));
  assert.equal(view.points[1].description,formatRussianText(source));
  assert.equal(view.points[1].descriptionVerbatim,undefined);
  assert.equal(view.title,formatRussianText(r.title));
  assert.deepEqual(view.routeLine,[]);
});
test("false or malformed flag does not bypass formatting; unsafe source is omitted", () => {
  const view=payloadRouteToRoute(payloadRouteToRouteDocument(route([
    point("a",1,{descriptionVerbatim:"true",editorialNote:note,editorialNoteSource:"javascript:alert(1)"}),
    point("b",2,{descriptionVerbatim:false,editorialNote:" ",editorialNoteSource:"https://example.invalid/note"}),
  ])));
  assert.equal(view.points[0].description,formatRussianText(source));
  assert.equal(view.points[0].editorialNoteSource,undefined);
  assert.equal(view.points[1].editorialNote,undefined);
  assert.equal(view.points[1].editorialNoteSource,undefined);
});
test("native anonymous point privacy retains only public opted-in body and its note",()=>{
  const input=route([point("a",1,{descriptionVerbatim:true,editorialNote:note}),point("hidden",2,{published:false,descriptionVerbatim:true,editorialNote:"PRIVATE"})]);
  const safe=redactRoutePoints(input);
  assert.deepEqual(safe.routePoints.map(p=>p.id),["a"]);
  const projected=payloadRouteToRoute(payloadRouteToRouteDocument(safe));
  assert.equal(projected.points[0].description,source);
  assert.equal(projected.points[0].editorialNote,formatRussianText(note));
  assert.ok(!JSON.stringify(projected).includes("PRIVATE"));
});

test("real route-point component renders author body separately from its editorial note", () => {
  const view=payloadRouteToRoute(payloadRouteToRouteDocument(route([
    point("a",1,{descriptionVerbatim:true,editorialNote:note,editorialNoteSource:"https://example.invalid/note"})
  ])));
  const html=renderToStaticMarkup(createElement(RoutePointsList,{points:view.points,onPointSelect:()=>{}}));
  const body=html.match(/<p[^>]*data-route-author-body=""[^>]*>([\s\S]*?)<\/p>/u);
  assert.ok(body);
  assert.equal(body[1],source);
  assert.match(body[0],/whitespace-pre-wrap/u);
  const separate=html.match(/<aside data-route-editorial-note="true"[^>]*>([\s\S]*?)<\/aside>/u);
  assert.ok(separate);
  assert.ok(separate[1].includes("Примечание редакции"));
  assert.ok(separate[1].includes(formatRussianText(note)));
  assert.ok(separate[1].includes("https://example.invalid/note"));
  assert.ok(!body[1].includes(note));
  assert.ok(html.indexOf("</button>") < html.indexOf("<aside"));
});
