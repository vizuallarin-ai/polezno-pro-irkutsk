import assert from "node:assert/strict";
import { test } from "node:test";
import {
  GUEST_KEY,
  MAX_SAVED,
  isRef,
  parseCatalog,
  assertCompleteCatalogPage,
  MAX_CATALOG_PER_KIND,
  MAX_CATALOG_ITEMS,
  projectSaved,
  publicHref,
  readSaved,
  saveRef,
  type Ref,
} from "../lib/traveler/guest";
import { isReadyRouteDoc, publicRouteFromRecord } from "../lib/routes";
const store = () => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => {
      values.set(k, v);
    },
    removeItem: (k: string) => {
      values.delete(k);
    },
  };
};
const place: Ref = { kind: "place", id: "17" },
  route: Ref = { kind: "route", id: "17" };
test("persist only stable public ids; place and route with same id are distinct", () => {
  const s = store();
  s.setItem("other-key", "unrelated consent");
  assert.deepEqual(readSaved(s), []);
  saveRef(s, { ...place, title: "private extra" } as Ref, true);
  saveRef(s, route, true);
  saveRef(s, route, true);
  assert.equal(s.getItem(GUEST_KEY), JSON.stringify([place, route]));
  assert.deepEqual(readSaved(s), [place, route]);
  saveRef(s, place, false);
  saveRef(s, route, false);
  assert.equal(s.getItem(GUEST_KEY), null);
  assert.equal(s.getItem("other-key"), "unrelated consent");
});
test("reject unstable, demo, empty, untyped or excessive ids", () => {
  for (const r of [
    { kind: "route", id: "point-1" },
    { kind: "route", id: "demo-route" },
    { kind: "place", id: "0" },
    { kind: "place", id: "-5" },
    { kind: "article", id: "1" },
    { kind: "place", id: "9007199254740992" },
  ])
    assert.equal(isRef(r), false);
  const s = store();
  for (let i = 1; i <= MAX_SAVED; i++)
    saveRef(s, { kind: "place", id: String(i) }, true);
  assert.throws(
    () => saveRef(s, { kind: "place", id: String(MAX_SAVED + 1) }, true),
    /full/,
  );
});
test("bad storage never causes silent overwrite and quota failures do not report success", () => {
  const s = store();
  s.setItem(GUEST_KEY, "not-json");
  assert.throws(() => saveRef(s, place, true));
  assert.equal(s.getItem(GUEST_KEY), "not-json");
  const locked = {
    ...store(),
    setItem() {
      throw Error("quota");
    },
  };
  assert.throws(() => saveRef(locked, route, true), /quota/);
  assert.deepEqual(readSaved(locked), []);
});
test("resolve strictly against current public data; no stale titles or previous URLs", () => {
  const visible = parseCatalog([
    { ...place, title: "A", slug: "a" },
    { ...route, title: "B", slug: "b" },
  ]);
  assert.throws(()=>parseCatalog([{...visible[1],privateField:"reject"}]),/catalog/);
  assert.equal(publicHref(visible[1]), "/map/b");
  const newer = parseCatalog([{ ...place, title: "Renamed", slug: "c" }]);
  const results = projectSaved([route, place], newer);
  assert.equal(results[0].item, undefined);
  assert.equal(results[1].item?.title, "Renamed");
  assert.equal(publicHref(results[1].item!), "/places/c");
  for (const bad of ["..", "x/y", "x?y", "#", "a\\b"])
    assert.throws(() => parseCatalog([{ ...place, title: "A", slug: bad }]));
});
test("editorial visibility rejects incomplete, drafts, hidden, and demo; true published candidate passes", () => {
  const doc = {
    slug: "river-walk",
    status: "published",
    title: "Прогулка у реки",
    description: "Самостоятельный маршрут по набережной Иркутска.",
  };
  assert.equal(isReadyRouteDoc(doc), true);
  for (const d of [
    { ...doc, status: "draft" },
    { ...doc, status: "hidden" },
    { ...doc, isDemo: true },
    { ...doc, slug: "demo-route" },
    { ...doc, title: "" },
  ])
    assert.equal(isReadyRouteDoc(d), false);
});

test("route listing, detail and guest catalog inspect the same raw public media before projection", () => {
  const base = { id: 33, slug: "river-walk", status: "published", title: "Прогулка у реки", description: "Самостоятельный маршрут по набережной Иркутска." };
  const clean = { id: 7, visibility: "public", filename: "river.jpg" };
  assert.equal(publicRouteFromRecord({ ...base, seo: { image: clean } })?.slug, base.slug);
  for (const ref of [ { ...clean, filename: "seed-cover.jpg" }, { ...clean, visibility: "private" }, 7 ]) {
    const raw = { ...base, seo: { image: ref } };
    assert.equal(isReadyRouteDoc(raw), false);
    assert.equal(publicRouteFromRecord(raw), null);
  }
  assert.equal(publicRouteFromRecord({ ...base, cover: 7 }), null);
});

test("exact v1 wire contract rejects duplicates, extras, sparse/malformed rows; typed numeric collisions remain valid", () => {
  const p={kind:"place" as const,id:"1",title:"Обычный\nзаголовок",slug:"legacy_место"};
  const r={kind:"route" as const,id:"1",title:"Маршрут",slug:"legacy_место"};
  assert.deepEqual(parseCatalog([p,r]),[p,r]);
  assert.throws(()=>parseCatalog([p,p]),/catalog/);
  assert.throws(()=>parseCatalog([p,{...p,id:"2"}]),/catalog/);
  assert.throws(()=>parseCatalog([{...p,privateField:"must reject"}]),/catalog/);
  assert.throws(()=>parseCatalog([{...p,title:""}]),/catalog/);
  assert.throws(()=>parseCatalog([{...p,id:1}]),/catalog/);
  assert.throws(()=>parseCatalog([null]),/catalog/);
  assert.throws(()=>parseCatalog(new Array(2)),/catalog/);
});
test("wire bounds match native per-kind limits, complete empty distinct from malformed and oversize",()=>{
  const places=Array.from({length:MAX_CATALOG_PER_KIND},(_,i)=>({kind:"place",id:String(i+1),title:"Place "+i,slug:"p-"+i}));
  const routes=Array.from({length:MAX_CATALOG_PER_KIND},(_,i)=>({kind:"route",id:String(i+1),title:"Route "+i,slug:"r-"+i}));
  assert.equal(parseCatalog([...places,...routes]).length,MAX_CATALOG_ITEMS);
  assert.throws(()=>parseCatalog([...places,{kind:"place",id:"501",title:"Extra",slug:"p-501"}]),/catalog/);
  assert.throws(()=>parseCatalog([...places,...routes,{kind:"place",id:"501",title:"Extra",slug:"p-501"}]),/catalog/);
  assert.deepEqual(parseCatalog([]),[]);
  assert.throws(()=>parseCatalog({items:[],partial:true}),/catalog/);
});
test("native snapshot completeness guard fails limited, inconsistent or unknown totals; complete empty stays valid",()=>{
 assert.doesNotThrow(()=>assertCompleteCatalogPage(0,0,false,500));
 assert.doesNotThrow(()=>assertCompleteCatalogPage(2,2,false,500));
 assert.throws(()=>assertCompleteCatalogPage(1,2,true,500),/incomplete/);
 assert.throws(()=>assertCompleteCatalogPage(1,2,false,500),/incomplete/);
 assert.throws(()=>assertCompleteCatalogPage(0,undefined,false,500),/incomplete/);
 assert.throws(()=>assertCompleteCatalogPage(0,0,undefined,500),/incomplete/);
});

