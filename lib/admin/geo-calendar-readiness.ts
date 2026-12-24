import type {Payload,Where} from "payload";
import {roleOf} from "@/payload/roles";
import {canReadRelated,relatedRecordSummary} from "./city-related-view";
import type {RegistryPrincipal} from "./page-field-registry";
import {asGeoRow,coordinatePairState,routeReadiness,calendarReadiness,type CalendarReadiness,type CoordinateState,type RouteReadiness} from "./geo-calendar-model";
export const GEO_COLLECTIONS=["places","partners","routes","events"] as const;
type Collection=typeof GEO_COLLECTIONS[number];
export type GeoQuery={collection:Collection;page:number;id:number|null};
export function canReadGeo(user:RegistryPrincipal|null|undefined):user is RegistryPrincipal{return canReadRelated(user);}
export function parseGeoQuery(params:URLSearchParams):GeoQuery|null{
 if([...params.keys()].some(k=>!["collection","page","id"].includes(k)||params.getAll(k).length!==1))return null;
 const collection=params.get("collection")||"places",page=params.get("page")||"1",id=params.get("id")||null;
 if(!GEO_COLLECTIONS.includes(collection as Collection)||!(/^[1-9]\d{0,2}$/).test(page)||Number(page)>250)return null;
 if(id!==null&&Number(page)!==1)return null;
 if(id!==null&&(!/^[1-9]\d{0,15}$/.test(id)||!Number.isSafeInteger(Number(id))))return null;
 return {collection:collection as Collection,page:Number(page),id:id===null?null:Number(id)};
}
type Item={id:string;label:string;status:string;editHref:string|null;coordinates?:CoordinateState;route?:RouteReadiness;calendar?:CalendarReadiness};
type Report={state:"complete"|"limited"|"unavailable";collection:Collection;page:number;hasNext:boolean;generatedAt:string;total:number|null;items:Item[]};
const PAGE=30;
export async function getGeoCalendarReadiness(payload:Payload,user:RegistryPrincipal,query:GeoQuery,now:Date=new Date()):Promise<Report>{
 if(!canReadGeo(user)||!GEO_COLLECTIONS.includes(query.collection))throw Error("Forbidden");
 const {collection,page,id}=query,base={collection,page,generatedAt:now.toISOString()};
 try{
  const where:Where=id===null?{}:{id:{equals:id}};
  const common={user,overrideAccess:false as const,depth:0,draft:false,where,limit:PAGE,page,sort:"id"};
  // No raw provider responses, private media or unrelated fields read into the
  // report; geographic values used only for diagnostics, not serialized.
  const result=collection==="places"?await payload.find({...common,collection:"places",select:{title:true,coordinates:true}}):
    collection==="partners"?await payload.find({...common,collection:"partners",select:{name:true,status:true,latitude:true,longitude:true}}):
    collection==="routes"?await payload.find({...common,collection:"routes",select:{title:true,status:true,routePoints:{lat:true,lng:true,order:true,published:true},routeGeometry:{activeSource:true,status:true,manualGeometry:true,apiGeometry:true,fallbackGeometry:true,showRouteLine:true,distanceMeters:true,durationMinutesMin:true,durationMinutesMax:true,pointsFingerprint:true,geometryReviewedAt:true},geoLine:true}}):
    await payload.find({...common,collection:"events",select:{title:true,status:true,startDate:true,endDate:true,isPast:true}});
  const items:Item[]=[];let limited=result.hasNextPage===true;
  for(const doc of result.docs){
   const r=asGeoRow(doc),summary=relatedRecordSummary(collection,r);
   if(!summary){limited=true;continue;}
   const item:Item={id:summary.ref.id,label:summary.label,status:summary.status,editHref:roleOf(user)==="developer"?null:"/admin/collections/"+collection+"/"+summary.ref.id};
   if(collection==="places"){const pair=asGeoRow(r.coordinates);item.coordinates=coordinatePairState(pair.lat,pair.lng);}
   else if(collection==="partners")item.coordinates=coordinatePairState(r.latitude,r.longitude);
   else if(collection==="routes"){item.route=routeReadiness(r);if(item.route.limited)limited=true;}
   else item.calendar=calendarReadiness(r,now);
   items.push(item);
  }
  return {...base,state:limited?"limited":"complete",hasNext:result.hasNextPage===true,total:result.totalDocs,items};
 }catch{return {...base,state:"unavailable",hasNext:false,total:null,items:[]};}
}

