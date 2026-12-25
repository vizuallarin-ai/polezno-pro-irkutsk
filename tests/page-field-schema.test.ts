/** Verify the registry against the actual Payload configs, not generated mocks. No DB reads/writes. */
import { strict as assert } from "node:assert";
import test from "node:test";
import type { CollectionConfig, Field, GlobalConfig, AccessArgs } from "payload";
import { PAGE_FIELD_REGISTRY } from "@/lib/admin/page-field-registry";
import { PublicHeadings } from "@/payload/globals/PublicHeadings";
import { SiteSettings } from "@/payload/globals/SiteSettings";
import { Navigation } from "@/payload/globals/Navigation";
import { Articles } from "@/payload/collections/Articles";
import { Excursions } from "@/payload/collections/Excursions";
import { Routes } from "@/payload/collections/Routes";
import { Events } from "@/payload/collections/Events";
import { Places } from "@/payload/collections/Places";
import { Photos } from "@/payload/collections/Photos";
import { Products } from "@/payload/collections/Products";
import { Makers } from "@/payload/collections/Makers";
import { ArPostcards } from "@/payload/collections/ArPostcards";
import { Guides } from "@/payload/collections/Guides";
import { PassportPages } from "@/payload/collections/PassportPages";
import { Partners } from "@/payload/collections/Partners";
import { PassportCategories } from "@/payload/collections/PassportCategories";
import { BusinessServices } from "@/payload/collections/BusinessServices";
import { Media } from "@/payload/collections/Media";

const globals=[PublicHeadings,SiteSettings,Navigation];
const collections=[Articles,Excursions,Routes,Events,Places,Photos,Products,Makers,ArPostcards,Guides,PassportPages,Partners,PassportCategories,BusinessServices,Media];
const configs=new Map<string,GlobalConfig|CollectionConfig>([...globals,...collections].map(c=>[c.slug,c]));
function flatten(fields:Field[],prefix="",result=new Map<string,Field>()):Map<string,Field>{
  for(const field of fields){
    if(field.type==="tabs"){
      for(const tab of field.tabs){const path="name" in tab&&tab.name?`${prefix}${tab.name}.`:prefix;flatten(tab.fields,path,result);}
      continue;
    }
    const path="name" in field&&field.name?`${prefix}${field.name}`:null;
    if(path)result.set(path,field);
    if("fields" in field&&Array.isArray(field.fields))flatten(field.fields,path?`${path}${field.type==="array"?"[]":""}.`:prefix,result);
  }
  return result;
}
const flattened=new Map([...configs].map(([slug,c])=>[slug,flatten(c.fields)]));
test("every stored field path and Payload field type exists, and no new headings schema is invented",()=>{
 const mismatches:string[]=[];
 for(const field of PAGE_FIELD_REGISTRY){
  const native=flattened.get(field.owner.slug)?.get(field.fieldPath);
  if(!native||native.type!==field.type)mismatches.push(`${field.id}: expected ${field.type}, native ${native?.type||"missing"}`);
 }
 assert.deepEqual(mismatches,[]);
 // One explicitly migrated NF2 heading; all other native field paths remain verified.
 assert.equal(flattened.get("public-headings")?.size,342);
 assert.equal(flattened.get("public-headings")?.get("home_freshness_heading")?.type,"textarea");
 const freshness=PAGE_FIELD_REGISTRY.find(field=>field.fieldPath==="home_freshness_heading");
 assert.equal(freshness?.id,"home_freshness_heading");
 assert.equal(freshness?.owner.slug,"public-headings");
 assert.equal(freshness?.type,"textarea");
 assert.deepEqual(freshness?.locations.map(location=>location.surface),["home","updates"]);
 assert.equal(flattened.get("media")?.get("editorialCrop")?.type,"json");
});
test("role exposure obeys real global/collection update and admin access",async()=>{
 for(const role of ["admin","editor","developer"] as const){
  const args={req:{user:{id:123,role}}} as unknown as AccessArgs;
  for(const field of PAGE_FIELD_REGISTRY){
    const config=configs.get(field.owner.slug)!;
    const update=await config.access?.update?.(args);
    const admin="admin" in (config.access||{})?await (config as CollectionConfig).access?.admin?.(args):true;
    const expected=update===true&&admin===true;
    assert.equal(field.editableBy.includes(role),expected,`${role} ${field.id}`);
  }
 }
});
