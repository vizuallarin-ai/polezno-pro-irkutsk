/** DEV-05: admin metadata only. Public renderers do not import this module.
 * Existing CMS fields are authoritative; this registry never stores values,
 * grants rights, writes content, resolves private media, or creates drafts. */
import { PUBLIC_HEADINGS } from "@/lib/public-headings-registry";
import { EXPLORE_CATEGORIES } from "@/lib/explore-constants";
import { isValidSlug } from "@/lib/slug";
import { isEditorialRole, roleOf, type UserWithRole } from "@/payload/roles";
import { ADMIN_BASE } from "./admin-routes";
import { PAGE_SURFACES, headingLocations, loc, retiredPassportHeadingReason, type SurfaceId } from "./page-field-locations";
import { ENTITY_FIELDS, MEDIA_FIELDS, STAFF, type RegistryField, type CollectionSlug } from "./page-entity-fields";
export type { RegistryField, FieldKind, FieldOwner, GlobalSlug, CollectionSlug } from "./page-entity-fields";
export type { PageLocation, SurfaceId } from "./page-field-locations";
export { EDITORIAL_CROP_USAGE, LEGACY_FIELD_ALIASES } from "./page-entity-fields";
export type HeadingSlotId=(typeof PUBLIC_HEADINGS)[number]["key"];
export type RegistryPrincipal=UserWithRole&{collection?:unknown};
function registryRole(user:RegistryPrincipal|null|undefined){return user?.collection==="users"&&validId(user.id)&&isEditorialRole(roleOf(user))?roleOf(user):null;}

const headingFields:RegistryField[]=PUBLIC_HEADINGS.map(d=>{
  const locations=headingLocations(d);
  return {id:d.key,owner:{kind:"global",slug:"public-headings"},fieldPath:d.key,type:"textarea",locale:"ru",localized:false,
    sectionLabel:d.label,locations,publication:"global-save",editableBy:STAFF,contentKind:"copy",state:locations.length?"registered":"inactive",
    note:!locations.length?(retiredPassportHeadingReason(d.key)??"Retained schema/history only: no active public render location."):locations.some(l=>l.state==="fallback")?"Conditional fallback; the current CMS relationship or section may take priority.":undefined};
});
// One identity per storage field, even when it appears on several pages.
const extendedEntityFields=ENTITY_FIELDS.map(field=>{
  if(field.owner.kind==="collection"&&field.owner.slug==="articles"&&["title","subtitle","excerpt","coverImage"].includes(field.fieldPath))return {...field,locations:[...field.locations,loc("home","stories","conditional"),loc("explore","featured","conditional")]};
  if(field.owner.kind==="collection"&&field.owner.slug==="photos"&&field.fieldPath==="isHomeHero")return {...field,locations:[loc("home","hero","conditional")]};
  if(field.owner.kind==="collection"&&field.owner.slug==="photos"&&["image","imageAlt","authorName"].includes(field.fieldPath))return {...field,locations:[...field.locations,loc("home","hero-or-gallery","conditional"),loc("photos","archive","conditional"),loc("explore","photos","conditional")]};
  return field;
});
export const PAGE_FIELD_REGISTRY:readonly RegistryField[]=[...headingFields,...extendedEntityFields,...MEDIA_FIELDS];
const byId=new Map(PAGE_FIELD_REGISTRY.map(field=>[field.id,field]));
if(byId.size!==PAGE_FIELD_REGISTRY.length)throw new Error("Duplicate page-field registry identity");
export function getPageField(id:string):RegistryField|undefined{return byId.get(id)}
export function getAdminPageFields(user:RegistryPrincipal|null|undefined):readonly RegistryField[]|null{
  const role=registryRole(user);return role?PAGE_FIELD_REGISTRY.filter(f=>f.editableBy.includes(role)):null;
}
export function getPublicHeadingLocations(key:HeadingSlotId){return byId.get(key)?.locations||[]}
export const getSurfaceTemplate=(surface:SurfaceId)=>PAGE_SURFACES[surface].path;
/** Existing heading field description, not new editable storage. */
export function headingAdminLocationHint(key:HeadingSlotId):string{
  const targets=getPublicHeadingLocations(key);
  if(!targets.length)return "Историческое поле: сейчас не выводится на сайте.";
  return "Место на сайте: "+[...new Set(targets.map(l=>getSurfaceTemplate(l.surface).replace(":category",l.category||":category")+(l.anchor?`#${l.anchor}`:"")))].join(", ")+(targets.some(l=>l.state!=="active")?" (условный блок или резервный текст).":".");
}

/** A record selection comes ONLY from a server-side Payload read with
 * overrideAccess:false, not from user JSON. publicReady records the existing
 * frontend read/readiness decision, including moderation/relationship checks. */
export type RecordSelection={collection:CollectionSlug;id:string|number;slug?:string;key?:string;status?:string;_status?:string;moderationStatus?:string;placementStatus?:string;isActive?:boolean;visibility?:string;publicReady?:boolean};
const validSlug=(value:unknown):value is string=>typeof value==="string"&&value.length<=160&&isValidSlug(value);
const validId=(value:unknown)=>typeof value==="number"?Number.isSafeInteger(value)&&value>0:typeof value==="string"&&/^[1-9][0-9]{0,15}$/.test(value);
const reserved:Partial<Record<CollectionSlug,readonly string[]>>={articles:["photos",...EXPLORE_CATEGORIES.map(c=>c.slug)],photos:["submit"],products:["makers","submit-maker","success"]};
function canonicalSlug(record:RecordSelection|undefined,collection:CollectionSlug):string|null{
  return record&&record.collection===collection&&validId(record.id)&&validSlug(record.slug)&&!reserved[collection]?.includes(record.slug)?record.slug:null;
}
function isPublished(record:RecordSelection):boolean{
  if(record.publicReady!==true)return false;
  switch(record.collection){
    case "articles":return record.status==="published"&&record._status==="published";
    case "photos":return record.status==="published"&&record.moderationStatus==="approved";
    case "makers":return record.status==="published"&&record.placementStatus==="active";
    case "guides":return record.isActive===true;
    case "places":return true;
    case "media":return record.visibility==="public";
    default:return record.status==="published";
  }
}

/** Resolve native Payload links only. No draft token or mutation capability is
 * created. The existing staff preview endpoint performs its own auth and read. */
export function resolvePageFieldTarget(user:RegistryPrincipal|null|undefined,id:string,locationIndex=0,record?:RecordSelection){
  const role=registryRole(user),field=byId.get(id);
  if(!role||!field||!field.editableBy.includes(role))return null;
  const ownerMatches=field.owner.kind==="collection"&&record?.collection===field.owner.slug&&validId(record.id);
  const editHref=field.owner.kind==="global"?`${ADMIN_BASE}/globals/${field.owner.slug}`:`${ADMIN_BASE}/collections/${field.owner.slug}${ownerMatches?`/${record!.id}`:""}`;
  const location=Number.isSafeInteger(locationIndex)&&locationIndex>=0?field.locations[locationIndex]:undefined;
  const surface=location&&PAGE_SURFACES[location.surface];
  let canonicalHref:string|null=null,staffPreviewHref:string|null=null;
  if(surface&&location&&field.state==="registered"){
    const dynamic="collection" in surface?surface.collection:undefined;
    if(dynamic){const slug=canonicalSlug(record,dynamic);if(slug&&record&&isPublished(record))canonicalHref=surface.path.replace(":slug",slug);}
    else if(surface.path.includes(":category")){const category=EXPLORE_CATEGORIES.find(c=>c.slug===location.category);if(category)canonicalHref=surface.path.replace(":category",category.slug);}
    else if(field.owner.kind==="global"||(ownerMatches&&record&&isPublished(record)))canonicalHref=surface.path;
    if(ownerMatches&&record?.collection==="passport-pages"){
      const validVersion=record.key==="project"||(location.surface==="passportAdult"&&record.key==="adult")||(location.surface==="passportChild"&&record.key==="child");
      if(!validVersion||(field.fieldPath.startsWith("mediaCoverage")&&record.key!=="project"))canonicalHref=null;
    }
    if(canonicalHref&&location.anchor)canonicalHref+=`#${location.anchor}`;
    if(ownerMatches&&record){
      if((record.collection==="articles"&&location.surface==="article")||(record.collection==="excursions"&&location.surface==="excursion")||(record.collection==="business-services"&&location.surface==="business")){
        const slug=canonicalSlug(record,record.collection);if(slug)staffPreviewHref=`/api/preview?${new URLSearchParams({collection:record.collection,slug})}`;
      }else if(record.collection==="passport-pages"&&["project","adult","child"].includes(record.key||"")&&!field.fieldPath.startsWith("mediaCoverage"))staffPreviewHref=`/passport-preview?version=${record.key==="child"?"child":"adult"}`;
      else if((record.collection==="partners"&&!(["stampImage","stampLocation","openingHours"].includes(field.fieldPath)))||record.collection==="passport-categories")staffPreviewHref="/passport-preview#partners";
    }
  }
  return {id:field.id,fieldPath:field.fieldPath,editHref,documentSelected:field.owner.kind==="global"||ownerMatches,canonicalHref,staffPreviewHref};
}
