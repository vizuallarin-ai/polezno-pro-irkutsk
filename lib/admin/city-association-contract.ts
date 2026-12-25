import {isRef} from "@/lib/traveler/guest";
/**
 * DEV-13 audit contract: native Payload association paths, not a second
 * catalogue/graph and not a public authorization resolver.
 * Schema parity is asserted against real config. Existing public loaders remain
 * authoritative; a native reference proves neither publication nor a place visit.
 */
export const AUDITED_COLLECTIONS=[
  "excursions","business-services","routes","articles","photos","reviews","events","products","makers","ar-postcards",
  "guides","media","places","partners","passport-categories","passport-pages",
] as const;
export type CityCollection=typeof AUDITED_COLLECTIONS[number];
export const AUDITED_GLOBALS=["site-settings","navigation"] as const;
export type AuditSource=CityCollection|typeof AUDITED_GLOBALS[number];
export type AssociationMeaning="direct"|"asset"|"legacy-direct"|"comparison"|"taxonomy"|"curation"|"edition-selection"|"standalone-place-selection";
export type NativeAssociation={source:AuditSource;path:string;target:CityCollection;kind:"relationship"|"upload";many:boolean;meaning:AssociationMeaning};
export const NATIVE_ASSOCIATIONS=[
  {source:"excursions",path:"cover",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"excursions",path:"relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"direct"},
  {source:"excursions",path:"guide",target:"guides",kind:"relationship",many:false,meaning:"direct"},
  {source:"excursions",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"routes",path:"cover",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"routes",path:"guide",target:"guides",kind:"relationship",many:false,meaning:"direct"},
  {source:"routes",path:"routePoints[].image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"routes",path:"audioGuide",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"routes",path:"pdfGuide",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"routes",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"articles",path:"coverImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"articles",path:"relatedRoute",target:"routes",kind:"relationship",many:false,meaning:"direct"},
  {source:"articles",path:"relatedExcursion",target:"excursions",kind:"relationship",many:false,meaning:"direct"},
  {source:"articles",path:"relatedPlaces",target:"places",kind:"relationship",many:true,meaning:"direct"},
  {source:"articles",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"photos",path:"image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"photos",path:"pairedPhoto",target:"photos",kind:"relationship",many:false,meaning:"comparison"},
  {source:"photos",path:"relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"direct"},
  {source:"photos",path:"relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"direct"},
  {source:"photos",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"reviews",path:"photo",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"events",path:"coverImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"events",path:"relatedRoute",target:"routes",kind:"relationship",many:false,meaning:"direct"},
  {source:"events",path:"relatedExcursion",target:"excursions",kind:"relationship",many:false,meaning:"direct"},
  {source:"events",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"products",path:"gallery[].image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"products",path:"maker",target:"makers",kind:"relationship",many:false,meaning:"direct"},
  {source:"products",path:"relatedRoute",target:"routes",kind:"relationship",many:false,meaning:"legacy-direct"},
  {source:"products",path:"relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"direct"},
  {source:"products",path:"relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"direct"},
  {source:"products",path:"relatedPhotos",target:"photos",kind:"relationship",many:true,meaning:"direct"},
  {source:"products",path:"relatedArPostcard",target:"ar-postcards",kind:"relationship",many:false,meaning:"direct"},
  {source:"products",path:"relatedArticle",target:"articles",kind:"relationship",many:false,meaning:"legacy-direct"},
  {source:"products",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"makers",path:"avatar",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"makers",path:"coverImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"makers",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"ar-postcards",path:"coverImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"ar-postcards",path:"postcardImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"ar-postcards",path:"animationVideo",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"ar-postcards",path:"animationPosterImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"ar-postcards",path:"audioFile",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"ar-postcards",path:"relatedProduct",target:"products",kind:"relationship",many:false,meaning:"direct"},
  {source:"ar-postcards",path:"relatedPhoto",target:"photos",kind:"relationship",many:false,meaning:"direct"},
  {source:"ar-postcards",path:"relatedRoute",target:"routes",kind:"relationship",many:false,meaning:"direct"},
  {source:"ar-postcards",path:"relatedMaterial",target:"articles",kind:"relationship",many:false,meaning:"direct"},
  {source:"ar-postcards",path:"seo.image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"guides",path:"photo",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"guides",path:"routes",target:"routes",kind:"relationship",many:true,meaning:"direct"},
  {source:"places",path:"photos[].image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"partners",path:"logo",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"partners",path:"category",target:"passport-categories",kind:"relationship",many:false,meaning:"taxonomy"},
  {source:"partners",path:"stampImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"passport-pages",path:"heroImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"passport-pages",path:"routes",target:"routes",kind:"relationship",many:true,meaning:"edition-selection"},
  {source:"passport-pages",path:"places",target:"places",kind:"relationship",many:true,meaning:"edition-selection"},
  {source:"passport-pages",path:"articles",target:"articles",kind:"relationship",many:true,meaning:"edition-selection"},
  {source:"passport-pages",path:"mediaCoverage[].image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"passport-pages",path:"mediaCoverage[].sourceMark",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"passport-pages",path:"gallery[].image",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"site-settings",path:"authorPhoto",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"site-settings",path:"heroVideo",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"site-settings",path:"heroVideoPoster",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"site-settings",path:"homeContent.scenarios.guest.photo",target:"photos",kind:"relationship",many:false,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.guest.relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.guest.relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.guest.relatedExcursions",target:"excursions",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.local.photo",target:"photos",kind:"relationship",many:false,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.local.relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.local.relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.local.relatedExcursions",target:"excursions",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.team.photo",target:"photos",kind:"relationship",many:false,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.team.relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.team.relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.team.relatedExcursions",target:"excursions",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.learn.photo",target:"photos",kind:"relationship",many:false,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.learn.relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.learn.relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.scenarios.learn.relatedExcursions",target:"excursions",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.places",target:"places",kind:"relationship",many:true,meaning:"standalone-place-selection"},
  {source:"site-settings",path:"homeContent.sections.baikal.photo",target:"photos",kind:"relationship",many:false,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.baikal.relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.baikal.relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.baikal.relatedExcursions",target:"excursions",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.club.photo",target:"photos",kind:"relationship",many:false,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.club.relatedArticles",target:"articles",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.club.relatedRoutes",target:"routes",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"homeContent.sections.club.relatedExcursions",target:"excursions",kind:"relationship",many:true,meaning:"curation"},
  {source:"site-settings",path:"defaultSeo.ogImage",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"site-settings",path:"founderPhoto",target:"media",kind:"upload",many:false,meaning:"asset"},
  {source:"site-settings",path:"ogImage",target:"media",kind:"upload",many:false,meaning:"asset"},
] as const satisfies readonly NativeAssociation[];

// Explicit existing relationship path only; names, titles, proximity and
// shared image IDs never fabricate a new canonical Place edge.
export function nativeAssociation(source:AuditSource,path:string):NativeAssociation|undefined{
  return NATIVE_ASSOCIATIONS.find(item=>item.source===source&&item.path===path);
}
export const CURRENT_CITY_SCOPE="irkutsk" as const;
// This constant is an audit/default scope; it is NOT a CityContext runtime,
// migration, multi-city partition or membership/permission mechanism.
export type CanonicalCityRef={city:typeof CURRENT_CITY_SCOPE;collection:CityCollection;id:string};
const collections=new Set<string>(AUDITED_COLLECTIONS);
function id(value:unknown):string|null{
  const v=typeof value==="number"?String(value):value;
  return typeof v==="string"&&/^[1-9][0-9]{0,15}$/u.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)>0?v:null;
}
export function canonicalCityRef(collection:CityCollection,value:unknown):CanonicalCityRef|null{
  if(!collections.has(collection))return null;
  const key=id(value);return key?{city:CURRENT_CITY_SCOPE,collection,id:key}:null;
}
export const refKey=(ref:CanonicalCityRef)=>[ref.city,ref.collection,ref.id].join(":");
export const sameCanonicalCityRef=(a:CanonicalCityRef,b:CanonicalCityRef)=>refKey(a)===refKey(b);
export function legacyGuestRef(kind:"place"|"route",value:unknown):CanonicalCityRef|null{
  if(!isRef({kind,id:value}))return null;
  return canonicalCityRef(kind==="place"?"places":"routes",value);
}
type Row=Record<string,unknown>;
const row=(value:unknown):Row=>value&&typeof value==="object"&&!Array.isArray(value)?value as Row:{};
const malformed=Symbol("malformed association");
function readPath(value:unknown,path:string):unknown[]{
  if(value===malformed)return[malformed];
  const [head,...tail]=path.split(".");
  if(!head)return[];
  let values:unknown[];
  if(head.endsWith("[]")){
    const raw=row(value)[head.slice(0,-2)];
    values=Array.isArray(raw)?raw:raw==null?[]:[malformed];
  }else values=[row(value)[head]];
  return tail.length?values.flatMap(item=>readPath(item,tail.join("."))):values;
}
function targetRef(association:NativeAssociation,value:unknown):CanonicalCityRef|null{
  if(value&&typeof value==="object"){
    const r=row(value);
    // Current native fields are monomorphic; do not reinterpret a different
    // target type or a polymorphic payload under the expected collection.
    if(r.relationTo!==undefined&&r.relationTo!==association.target)return null;
    return canonicalCityRef(association.target,r.id);
  }
  return canonicalCityRef(association.target,value);
}
export type NativeAssociationDiagnostic={
  association:NativeAssociation; refs:Array<{ref:CanonicalCityRef;occurrences:number}>; malformedCount:number;
};
export function diagnoseNativeAssociation(association:NativeAssociation,record:unknown):NativeAssociationDiagnostic{
  const verified=nativeAssociation(association.source,association.path);
  if(!verified||verified.target!==association.target||verified.kind!==association.kind||verified.many!==association.many)throw Error("Unknown native association");
  const refs=new Map<string,{ref:CanonicalCityRef;occurrences:number}>();let malformedCount=0;
  for(const raw of readPath(record,verified.path)){
    if(raw==null||raw==="")continue;
    const values=verified.many?(Array.isArray(raw)?raw:[malformed]):Array.isArray(raw)?[malformed]:[raw];
    for(const value of values){
      const ref=targetRef(verified,value);
      if(!ref){malformedCount++;continue;}
      const key=refKey(ref),prev=refs.get(key);refs.set(key,{ref,occurrences:(prev?.occurrences||0)+1});
    }
  }
  return {association:verified,refs:[...refs.values()],malformedCount};
}
/** A closed, complete index supplied by an EXISTING public resolver may
 * establish membership. A partial/error index cannot establish absence. */
export type PublicTargetIndex={state:"ready"|"limited"|"unavailable";refs:readonly CanonicalCityRef[]};
export function diagnosePublicMembership(ref:CanonicalCityRef,index:PublicTargetIndex):"present"|"absent-in-complete-index"|"unknown"{
  if(index.state==="unavailable")return "unknown";
  if(index.refs.some(candidate=>sameCanonicalCityRef(candidate,ref)))return "present";
  return index.state==="ready"?"absent-in-complete-index":"unknown";
}
export const NON_CANONICAL_HINTS=[
  {id:"shared-public-media",callSite:"lib/discovery.ts:discovery; lib/search/catalog.ts:buildCatalog",evidence:"Identical permitted media ID can explain an image/cover, not an editorial Place relation."},
  {id:"matching-point-title-coordinates",callSite:"lib/discovery.ts:discovery",evidence:"Embedded RoutePoint title and <0.001 lat/lng tolerance; no Place foreign key."},
  {id:"matching-venue-name",callSite:"lib/discovery.ts:eventsAtPlace/sameVenue",evidence:"Normalized title/venue equality, no Event-to-Place ID."},
  {id:"shared-story",callSite:"app/(site)/places/[slug]/page.tsx",evidence:"Places linked by one story are related editorially, not necessarily geographically nearby."},
  {id:"map-places",callSite:"lib/route-adapters.ts:routeToMapRoute",evidence:"MapRoute.places contains embedded route markers; never canonical Place IDs."},
] as const;
