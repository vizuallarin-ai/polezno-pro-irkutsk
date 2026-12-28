import { APIError, type CollectionAfterReadHook, type CollectionBeforeOperationHook } from "payload";
import { isEditorialRole, roleOf, type UserWithRole } from "../roles";

/** Only keep confirmed public rows. If a partial select omitted flags, fail closed.
 * A line can contain an unpublished stop previously present in a manual or API
 * geometry. Do not attempt to derive or sanitize a line from its coordinates. */
export function redactRoutePoints<T extends Record<string, unknown>>(doc:T):T {
  const points=Array.isArray(doc.routePoints)?doc.routePoints:null;
  const visible=points?.filter(point=>point&&typeof point==="object"&&
    Object.prototype.hasOwnProperty.call(point,"published")&&(point.published===true||point.published===null));
  if(points&&visible?.length===points.length)return doc;
  const safe:Record<string,unknown>={...doc};
  if(points) safe.routePoints=visible;
  if("geoLine" in safe)safe.geoLine=null;
  if("routeGeometry" in safe)safe.routeGeometry={activeSource:"none",showRouteLine:false,status:"needs_review"};
  // Redact an existing valid public count, but never turn missing/invalid
  // native count into positive provenance only when hidden rows were removed.
  if(points&&"pointsCount" in safe&&typeof safe.pointsCount==="number"&&
     Number.isSafeInteger(safe.pointsCount)&&
     (safe.pointsCount===points.length||safe.pointsCount===visible?.length))safe.pointsCount=visible?.length??0;
  else if(points&&"pointsCount" in safe&&safe.pointsCount!=null)safe.pointsCount=null;
  return safe as T;
}

export const redactUnpublishedRoutePoints:CollectionAfterReadHook=({doc,req,overrideAccess})=>{
  // Server-only trusted internal reads/imports remain unchanged. Public Local
  // API reads with overrideAccess:false are intentionally covered too.
  if(isEditorialRole(roleOf(req.user as UserWithRole|null))|| (overrideAccess===true&&req.payloadAPI==="local"))return doc;
  return redactRoutePoints(doc);
};
const sensitivePath=(value:string)=>/^-?(?:routePoints|routeGeometry|geoLine|cardPresentation)(?:[._]|$)/.test(value);
export function hasSensitiveRouteQuery(value:unknown):boolean {
  if(Array.isArray(value))return value.some(hasSensitiveRouteQuery);
  if(!value||typeof value!=="object")return false;
  return Object.entries(value).some(([key,nested])=>sensitivePath(key)||hasSensitiveRouteQuery(nested));
}
/** Prevent hidden point content from becoming a count/filter/sort/distinct oracle. */
export const protectRoutePointQueries:CollectionBeforeOperationHook=({args,operation,req})=>{
  const scope=args as {overrideAccess?:boolean;where?:unknown;sort?:string|string[];field?:string};
  if(isEditorialRole(roleOf(req.user as UserWithRole|null))||(scope.overrideAccess===true&&req.payloadAPI==="local"))return args;
  if(["read","count","readDistinct"].includes(operation)){
    const sorts=typeof scope.sort==="string"?scope.sort.split(","):Array.isArray(scope.sort)?scope.sort:[];
    if(hasSensitiveRouteQuery(scope.where)||sorts.some(sensitivePath)||(scope.field&&sensitivePath(scope.field)))throw new APIError("Private route query",403);
  }
  return args;
};