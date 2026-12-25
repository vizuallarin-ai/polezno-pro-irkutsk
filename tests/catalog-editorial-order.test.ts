import test from "node:test";
import assert from "node:assert/strict";
import { generateNKeysBetween, generateKeyBetween } from "payload/shared";
import { captureCatalogEditorialWrite, isCatalogEditorialWrite, preserveCatalogOrderOnRestore, recommendedField, isValidCatalogOrderKey } from "../payload/hooks/catalog-order";
import { syncRouteGeometryBeforeChange } from "../payload/hooks/sync-route-geometry";
import { CATALOG_ORDER_MARKERS } from "../payload/migrations/20261225_150000_catalog_order_recommendations";
import type { CollectionBeforeOperationHook, CollectionBeforeChangeHook } from "payload";

type OperationArgs = Parameters<CollectionBeforeOperationHook>[0];
type ChangeArgs = Parameters<CollectionBeforeChangeHook>[0];

test("native fractional order is lexicographic and leaves room for append and insertion", () => {
  const keys = generateNKeysBetween(null, null, 150);
  assert.deepEqual([...keys].sort(), keys);
  assert.equal(new Set(keys).size, 150);
  assert(keys[12] < generateKeyBetween(keys[12], keys[13]));
  assert(generateKeyBetween(keys.at(-1)!, null) > keys.at(-1)!);
});
test("recommendation is opt-in, not isFeatured and not an order field", () => {
  assert.equal(recommendedField.name, "recommended");
  assert.equal(recommendedField.defaultValue, false);
  assert.equal(CATALOG_ORDER_MARKERS.columns.length, 8);
  assert.equal(CATALOG_ORDER_MARKERS.defaults.length, 4);
});
test("pure record move recognized on raw args, preserves complete geometry, combined data never bypasses", async () => {
  const req = {context:{}};
  const originalDoc = {routePoints:[{lat:52.28,lng:104.28}], pointsCount:1, routeGeometry:{manual:"untouched"}, geoLine:{type:"LineString",coordinates:[[104.28,52.28],[104.29,52.29]]}};
  await captureCatalogEditorialWrite({args:{data:{_order:"a1"}},operation:"update",req} as unknown as OperationArgs);
  assert.equal(isCatalogEditorialWrite(req.context),true);
  const data = {...originalDoc, _order:"a1"};
  assert.deepEqual(await syncRouteGeometryBeforeChange({data, originalDoc, context:req.context} as unknown as ChangeArgs),data);
  await captureCatalogEditorialWrite({args:{data:{_order:"a2",routePoints:[]}},operation:"update",req} as unknown as OperationArgs);
  assert.equal(isCatalogEditorialWrite(req.context),false);
});
test("restore keeps current catalog key while ordinary restores carry recommendation independently", async () => {
  const data = {_order:"a0",recommended:true};
  assert.deepEqual(await preserveCatalogOrderOnRestore({context:{isRestoringVersion:true},data,originalDoc:{_order:"a5"}} as unknown as ChangeArgs),{_order:"a5",recommended:true});
  assert.deepEqual(await preserveCatalogOrderOnRestore({context:{},data,originalDoc:{_order:"a5"}} as unknown as ChangeArgs),data);
  assert.throws(()=>preserveCatalogOrderOnRestore({context:{isRestoringVersion:true},data,originalDoc:{}} as unknown as ChangeArgs));
});

test("validates native beginning, tail and fractional keys, including 9z", () => {
  const head=generateKeyBetween(null,"a0");
  assert.equal(head,"9z");
  const keys=generateNKeysBetween(head,null,150);
  for(const key of [head,...keys,generateKeyBetween(keys[2],keys[3]),generateKeyBetween(null,head)]) assert(isValidCatalogOrderKey(key),key);
  for(const key of [null,42,"","bogus!","a","0","a00!","a0"+"0".repeat(300)]) assert.equal(isValidCatalogOrderKey(key),false);
});
