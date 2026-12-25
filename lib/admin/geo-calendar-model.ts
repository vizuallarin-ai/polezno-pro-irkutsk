import {isValidLat,isValidLng,normalizeLineString} from "@/lib/route-geometry/coordinates";
import {getPublicRouteGeometry,validateRoutePoints} from "@/lib/route-geometry/service";
import {computePointsFingerprint} from "@/lib/route-geometry/hash";
import type {RouteGeometryFields,RoutePointInput} from "@/lib/route-geometry/types";
import {EVENT_TIME_ZONE,addCalendarDays,irkutskDay,irkutskMidnight,parseEventInstant} from "@/lib/events/calendar";
type Row=Record<string,unknown>;
export const asGeoRow=(x:unknown):Row=>x&&typeof x==="object"&&!Array.isArray(x)?x as Row:{};
export type CoordinateState="valid-range"|"missing"|"partial"|"invalid"|"zero-pair";
const absent=(x:unknown)=>x===null||x===undefined;
export function coordinatePairState(lat:unknown,lng:unknown):CoordinateState{
 if(absent(lat)&&absent(lng))return "missing";
 if(!absent(lat)&&(typeof lat!=="number"||!isValidLat(lat)))return "invalid";
 if(!absent(lng)&&(typeof lng!=="number"||!isValidLng(lng)))return "invalid";
 if(absent(lat)||absent(lng))return "partial";
 return lat===0&&lng===0?"zero-pair":"valid-range";
}
export type RouteReadiness={
 scanned:number;hidden:number;pointStates:Record<CoordinateState,number>;visiblePointStates:Record<CoordinateState,number>;
 limited:boolean;nativeValid:number|null;nativeInvalid:number|null;configuredSource:string;resolvedSource:string;
 geometryStatus:string;geometryShapeBasis:"configured"|"resolved"|"not-evaluated";geometryShape:"missing"|"invalid"|"normalized-with-loss"|"valid-shape"|"hidden-line"|"unknown";
 fingerprint:"matches"|"changed"|"missing"|"unknown";storedMetrics:"absent"|"partial"|"valid-numbers"|"invalid";
 reviewDateRecorded:boolean;
};
const stateCounts=():Record<CoordinateState,number>=>({"valid-range":0,missing:0,partial:0,invalid:0,"zero-pair":0});
const sourceNames=new Set(["manual","yandex_api","fallback","none"]);
const statusNames=new Set(["draft","active","needs_review","error","archived"]);
const enumValue=(x:unknown,allowed:Set<string>)=>typeof x==="string"&&allowed.has(x)?x:"unknown";
const positive=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)&&x>0;
const POINT_CAP=250,VERTEX_CAP=10000;
function lineShape(raw:unknown):RouteReadiness["geometryShape"]{
 if(absent(raw))return "missing";
 const coords=asGeoRow(raw).coordinates;
 if(Array.isArray(coords)&&coords.length>VERTEX_CAP)return "unknown";
 const normalized=normalizeLineString(raw);
 if(!normalized)return "invalid";
 return Array.isArray(coords)&&coords.length===normalized.coordinates.length&&coords.every(v=>Array.isArray(v)&&v.length===2&&typeof v[0]==="number"&&typeof v[1]==="number"&&isValidLng(v[0])&&isValidLat(v[1])&&!(v[0]===0&&v[1]===0))?"valid-shape":"normalized-with-loss";
}
export function routeReadiness(doc:unknown):RouteReadiness{
 const r=asGeoRow(doc),geo=asGeoRow(r.routeGeometry);
 const rawPoints=Array.isArray(r.routePoints)?r.routePoints:[];
 const points=rawPoints.slice(0,POINT_CAP).map(asGeoRow);
 const limited=rawPoints.length>POINT_CAP||(!absent(r.routePoints)&&!Array.isArray(r.routePoints));
 const counts=stateCounts(),visibleCounts=stateCounts();let hidden=0;
 for(const p of points){const state=coordinatePairState(p.lat,p.lng);counts[state]++;if(p.published===false)hidden++;else visibleCounts[state]++;}
 const configuredSource=enumValue(geo.activeSource,sourceNames);
 const geometryStatus=enumValue(geo.status,statusNames);
 let nativeValid:number|null=null,nativeInvalid:number|null=null,resolvedSource="unknown";
 let geometryShape:RouteReadiness["geometryShape"]="unknown";
 let geometryShapeBasis:RouteReadiness["geometryShapeBasis"]="not-evaluated";
 let fingerprint:RouteReadiness["fingerprint"]="unknown";
 // Native validator and resolver are called only for bounded, shape-compatible
 // inputs. No guessing missing coordinates or outputting location/fingerprint.
 const hasNumericPoints=points.every(p=>typeof p.lat==="number"&&typeof p.lng==="number"&&(p.order===undefined||p.order===null||typeof p.order==="number"&&Number.isFinite(p.order)));
 if(!limited&&hasNumericPoints){
  const native=points as unknown as RoutePointInput[];
  const valid=validateRoutePoints(native);
  nativeValid=valid.valid.length;nativeInvalid=valid.invalidIndexes.length;
  if(geo.pointsFingerprint==null||geo.pointsFingerprint==="")fingerprint="missing";
  else if(points.every(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)))fingerprint=computePointsFingerprint(native)===geo.pointsFingerprint?"matches":"changed";
  const geometries=[geo.manualGeometry,geo.apiGeometry,geo.fallbackGeometry,r.geoLine];
  const oversized=geometries.some(v=>Array.isArray(asGeoRow(v).coordinates)&&(asGeoRow(v).coordinates as unknown[]).length>VERTEX_CAP);
  if(!oversized){
   const resolved=getPublicRouteGeometry({routePoints:native,routeGeometry:geo as RouteGeometryFields,legacyGeoLine:normalizeLineString(r.geoLine)});
   resolvedSource=enumValue(resolved.source,sourceNames);
   if(geo.showRouteLine===false)geometryShape="hidden-line";
   else{
    const selectedRaw=configuredSource==="manual"?geo.manualGeometry:configuredSource==="yandex_api"?geo.apiGeometry:configuredSource==="fallback"?geo.fallbackGeometry:null;
    // A configured but invalid line must stay visible as a diagnostic even
    // when the existing renderer falls back to another source.
    if(!absent(selectedRaw)){geometryShape=lineShape(selectedRaw);geometryShapeBasis="configured";}
    else if(resolved.geometry){geometryShape=lineShape(resolved.geometry);geometryShapeBasis="resolved";}
    else geometryShape="missing";
   }
  }
 }
 const metrics=[geo.distanceMeters,geo.durationMinutesMin,geo.durationMinutesMax];
 const storedMetrics=metrics.every(absent)?"absent":metrics.some(v=>!absent(v)&&!positive(v))||
   positive(metrics[1])&&positive(metrics[2])&&Number(metrics[1])>Number(metrics[2])?"invalid":metrics.some(absent)?"partial":"valid-numbers";
 return {scanned:points.length,hidden,pointStates:counts,visiblePointStates:visibleCounts,limited,nativeValid,nativeInvalid,configuredSource,resolvedSource,geometryStatus,geometryShapeBasis,geometryShape,fingerprint,storedMetrics,reviewDateRecorded:typeof geo.geometryReviewedAt==="string"&&Number.isFinite(Date.parse(geo.geometryReviewedAt))};
}
export type CalendarReadiness={
 timezone:typeof EVENT_TIME_ZONE;interval:"valid"|"missing-start"|"invalid-start"|"invalid-end"|"reversed"|"no-end";
 timeState:"upcoming"|"ongoing"|"elapsed"|"start-passed-no-end"|"civil-day-current"|"unknown";
 startDay:string|null;endDay:string|null;startLocalTime:string|null;endLocalTime:string|null;storedIsPast:boolean|null;derivedIsPast:boolean|null;pastFlag:"matches-legacy-derived"|"stale"|"unknown";
};
const timeFmt=new Intl.DateTimeFormat("ru-RU",{timeZone:EVENT_TIME_ZONE,hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function calendarReadiness(doc:unknown,now:Date):CalendarReadiness{
 const r=asGeoRow(doc),start=parseEventInstant(r.startDate),end=parseEventInstant(r.endDate);
 const base:CalendarReadiness={timezone:EVENT_TIME_ZONE,interval:absent(r.startDate)?"missing-start":"invalid-start",timeState:"unknown",startDay:null,endDay:null,startLocalTime:null,endLocalTime:null,storedIsPast:typeof r.isPast==="boolean"?r.isPast:null,derivedIsPast:null,pastFlag:"unknown"};
 if(!start||!Number.isFinite(now.getTime()))return base;
 base.startDay=irkutskDay(start.ms);
 base.startLocalTime=start.dateOnly?null:timeFmt.format(start.ms);
 base.endLocalTime=end&&!end.dateOnly?timeFmt.format(end.ms):null;
 if(!end&&!absent(r.endDate)&&r.endDate!=="")return {...base,interval:"invalid-end"};
 if(end&&end.ms<start.ms)return {...base,interval:"reversed",endDay:irkutskDay(end.ms)};
 base.interval=end?"valid":"no-end";
 base.endDay=end?irkutskDay(end.ms):null;
 if(now.getTime()<start.ms)base.timeState="upcoming";
 else if(end){
  const exclusive=end.dateOnly?Date.parse(irkutskMidnight(addCalendarDays(irkutskDay(end.ms),1))):end.ms;
  base.timeState=now.getTime()<exclusive?"ongoing":"elapsed";
 }else if(start.dateOnly&&irkutskDay(now)===base.startDay)base.timeState="civil-day-current";
 else base.timeState="start-passed-no-end";
 // Compare only explicit timed instants with the legacy persisted write-time
 // flag. Date-only civil semantics differ and cannot attest staleness.
 if(!start.dateOnly&&(!end||!end.dateOnly)){
  const derived=(end?.ms??start.ms)<now.getTime();
  base.derivedIsPast=derived;
 if(typeof r.isPast==="boolean")base.pastFlag=derived===r.isPast?"matches-legacy-derived":"stale";
 }
 return base;
}

