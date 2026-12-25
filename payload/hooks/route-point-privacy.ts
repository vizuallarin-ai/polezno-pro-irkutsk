import type { CollectionAfterReadHook } from "payload";
import { isEditorialRole, roleOf, type UserWithRole } from "../roles";

/** Only keep confirmed public rows. If a partial select omitted flags, fail closed.
 * A line can contain an unpublished stop previously present in a manual or API
 * geometry. Do not attempt to derive or sanitize a line from its coordinates. */
export function redactRoutePoints<T extends Record<string, unknown>>(doc:T):T {
  const points=Array.isArray(doc.routePoints)?doc.routePoints:null;
  const visible=points?.filter(point=>point&&typeof point==="object"&&
    Object.prototype.hasOwnProperty.call(point,"published")&&point.published!==false);
  if(points&&visible?.length===points.length)return doc;
  const safe:Record<string,unknown>={...doc};
  if(points) safe.routePoints=visible;
  if("geoLine" in safe)safe.geoLine=null;
  if("routeGeometry" in safe)safe.routeGeometry={activeSource:"none",showRouteLine:false,status:"needs_review"};
  if(points&&"pointsCount" in safe)safe.pointsCount=visible?.length??0;
  return safe as T;
}

export const redactUnpublishedRoutePoints:CollectionAfterReadHook=({doc,req,overrideAccess})=>{
  // Server-only trusted internal reads/imports remain unchanged. Public Local
  // API reads with overrideAccess:false are intentionally covered too.
  if(isEditorialRole(roleOf(req.user as UserWithRole|null))|| (overrideAccess===true&&req.payloadAPI==="local"))return doc;
  return redactRoutePoints(doc);
};