import assert from "node:assert/strict";
import test from "node:test";
import type { Place } from "@/payload-types";
import type { Payload } from "payload";
import { projectSelectedPlaces } from "@/lib/route-place-source";
import { readPublicPlaceSelection } from "@/lib/discovery";
import { selectHomePlaces } from "@/lib/home-places";
import { bodyHash, planRoutePlaces, assertRoutePlacePlanFresh, type CatalogSnapshot, type CatalogIntent } from "@/lib/route-place-plan";

const prose = "Однажды..  как было - так и есть.\n\nТочная пунктуация.";
const note = "Отдельное примечание.";
const points = Array.from({length:9},(_,i)=>({id:"row-"+i,title:"Место "+i,lat:52.28+i/1000,lng:104.30+i/1000,
  description:prose+" "+i,descriptionVerbatim:true,published:true,order:i+1,whatToNotice:"Отдельно адрес",editorialNote:note,editorialNoteSource:"https://example.org/note"}));
const route = {id:2,slug:"sekrety-karla-marksa-chast-1",title:"Секреты Карла Маркса",status:"published",type:"free",description:"Маршрут",routePoints:points};
const ordinary = {id:7,slug:"ordinary",title:"Самостоятельный текст",coordinates:{lat:52.2,lng:104.2},description:"Авторский текст",photos:[]};
const hidden = {id:8,slug:"lower-embankment",title:"Нижняя набережная",coordinates:{lat:52.21,lng:104.21},description:"Старый текст",photos:[]};
const p = (i=0) => ({id:10+i,slug:"point-"+i,title:points[i].title,coordinates:{lat:points[i].lat,lng:points[i].lng},sourceRouteId:2,sourceRoutePointId:points[i].id,photos:[]}) as unknown as Place;
const project = (places = [p()], sources = [route]) => projectSelectedPlaces(places, sources);

test("exact point prose, independent notes, route link, no private reference or source media", () => {
  const place = {...p(),photos:[{image:{id:99,visibility:"private",url:"/private",alt:"PRIVATE"}}]} as unknown as Place;
  const source = {...route, routePoints: [{...points[0],image:{visibility:"public",url:"/unapproved-copy"}},...points.slice(1)]};
  const [item] = project([place],[source]);
  assert.equal(item.description,points[0].description);
  assert.equal(item.descriptionVerbatim,true);
  assert.equal(item.editorialNote,note);
  assert.equal(item.sourceWhatToNotice,"Отдельно адрес");
  assert.deepEqual(item.sourceRoute,{slug:route.slug,title:route.title});
  assert.equal(item.editorialNoteSource,"https://example.org/note");
  assert.deepEqual(item.photos,[]);
  assert(!JSON.stringify(item).includes("sourceRouteId"));
  assert(!JSON.stringify(item).includes("row-0"));
  assert(!JSON.stringify(item).includes("PRIVATE"));
  assert(!JSON.stringify(item).includes("unapproved-copy"));
  assert.equal(selectHomePlaces([item],[])[0].description,points[0].description);
  assert.equal(selectHomePlaces([item],[])[0].descriptionVerbatim,true);
});
test("private/paid/hidden/missing/duplicate/malformed/unapproved sources fail closed", () => {
  for (const sources of [
    [], [{...route,status:"draft"}], [{...route,type:"paid"}], [route,route],
    [{...route,routePoints:points.slice(1)}], [{...route,routePoints:[points[0],points[0]]}],
    [{...route,routePoints:[{...points[0],published:false}]}],
    [{...route,routePoints:[{...points[0],published:null}]}],
    [{...route,routePoints:[{...points[0],descriptionVerbatim:false}]}],
    [{...route,routePoints:[{...points[0],lat:999}]}],
    [{...route,cover:{visibility:"private"}}],
  ] as typeof route[][]) assert.deepEqual(project([p()],sources),[]);
  assert.deepEqual(project([{...p(),sourceRoutePointId:null}]),[]);
  assert.deepEqual(project([p(),{...p(),id:99}],[]),[]);
  assert.deepEqual(project([p(),{...p(),id:99}],[route]),[]);
  assert.equal(project([ordinary as unknown as Place],[])[0].description,ordinary.description);
  assert.equal(project([p()],[{...route,routePoints:[{...points[0],editorialNoteSource:"javascript:alert(1)"}]}])[0].editorialNoteSource, undefined);
});
test("ordinary and strict selection use the same source query, ordering and public filtering", async () => {
  const calls: unknown[]=[];
  const fixture = {findGlobal:async()=>({homeContent:{sections:{places:[7,10,11]}}}),
    find:async(args:{collection:string})=>{
      calls.push(args);
      const docs=args.collection==="routes"?[route]:[ordinary,p(0),p(1)];
      return {docs,totalDocs:docs.length,hasNextPage:false};
    }} as unknown as Payload;
  for (const strict of [false,true]) assert.deepEqual((await readPublicPlaceSelection(fixture,strict)).map(p=>p.id),[7,10,11]);
  assert((calls[1] as {overrideAccess:boolean}).overrideAccess===false);
  const fields=(calls[1] as {select:{routePoints:Record<string,boolean>}}).select.routePoints;
  assert.equal(fields.published,true);assert.equal(fields.id,true);assert.equal(fields.descriptionVerbatim,true);
  assert.equal(fields.description,true);assert.equal(fields.image,undefined);
});
function fixture(): {snapshot: CatalogSnapshot; intent: CatalogIntent} {
  const snapshot = {route,places:[ordinary,hidden],selection:[8,7]};
  const intent = {routeId:2,routeSlug:route.slug,hide:{id:8,title:hidden.title,slug:hidden.slug},
    points:points.map((q,i)=>({id:q.id,bodyHash:bodyHash(q.description),title:q.title,lat:q.lat,lng:q.lng,slug:"point-"+i}))};
  return {snapshot,intent};
}
test("nine exact source refs, hide only selection, reuse no-op, idempotent applied state",()=>{
  const {snapshot,intent}=fixture();
  const plan=planRoutePlaces(snapshot,intent);
  assert.equal(plan.creates.length,9);assert.equal(plan.updates.length,0);
  assert.equal(plan.nextSelection[0],7);assert(!plan.nextSelection.includes(8));
  assert(plan.creates.every(p=>!("description" in p)));
  assertRoutePlacePlanFresh(snapshot,plan);
  const created=plan.creates.map((p,i)=>({...p,id:10+i}));
  const applied={...snapshot,places:[...snapshot.places,...created],selection:[7,...created.map(p=>p.id)]};
  const replay=planRoutePlaces(applied,intent);
  assert.deepEqual([replay.creates.length,replay.updates.length,replay.selectionChanged],[0,0,false]);
  assert.throws(()=>assertRoutePlacePlanFresh(applied,plan),/stale/);
  assert(applied.places.some(p=>p.id===8));
});
test("manual same place reuse preserves independent data and ambiguity requires review",()=>{
  const {snapshot,intent}=fixture();
  const existing={...p(),description:points[0].description};
  const s={...snapshot,places:[...snapshot.places,{...existing,sourceRouteId:null,sourceRoutePointId:null}]};
  assert.throws(()=>planRoutePlaces(s,intent),/collision/);
  intent.points[0].existingId=10;
  assert.equal(planRoutePlaces(s,intent).updates[0].id,10);
  assert.throws(()=>planRoutePlaces({...s,places:[...snapshot.places,{...existing,description:"independent",sourceRouteId:null,sourceRoutePointId:null}]},intent),/editorial body conflict/);
  assert.throws(()=>planRoutePlaces({...s,route:{...route,routePoints:[{...points[0],description:"changed"},...points.slice(1)]}},intent),/drift/);
  assert.throws(()=>planRoutePlaces(s,{...intent,hide:{...intent.hide,id:7}}),/embankment/);
});
