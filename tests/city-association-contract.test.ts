import test from "node:test";
import assert from "node:assert/strict";
import type {Field} from "payload";
import config from "@/payload.config";
import {
  AUDITED_COLLECTIONS,AUDITED_GLOBALS,CURRENT_CITY_SCOPE,NATIVE_ASSOCIATIONS,NON_CANONICAL_HINTS,
  canonicalCityRef,nativeAssociation,diagnoseNativeAssociation,diagnosePublicMembership,
  sameCanonicalCityRef,legacyGuestRef,refKey,type AuditSource,type CityCollection,
} from "@/lib/admin/city-association-contract";
import {buildCatalog,type Source} from "@/lib/search/catalog";
import {normalizePublicHttpsUrl} from "@/lib/contact-display";

type NativeRow={source:string;path:string;kind:string;target:unknown;many:boolean};
function flatten(source:string,fields:Field[],prefix="",out:NativeRow[]=[]):NativeRow[]{
  for(const field of fields){
    if(field.type==="tabs"){
      for(const tab of field.tabs)flatten(source,tab.fields,"name" in tab&&tab.name?prefix+tab.name+".":prefix,out);
      continue;
    }
    const path="name" in field&&field.name?prefix+field.name:null;
    if(path&&(field.type==="relationship"||field.type==="upload"))
      out.push({source,path,kind:field.type,target:field.relationTo,many:field.hasMany===true});
    if("fields" in field&&Array.isArray(field.fields))flatten(source,field.fields,path?path+(field.type==="array"?"[]":"")+".":prefix,out);
  }
  return out;
}
const byPath=(a:NativeRow,b:NativeRow)=>(a.source+":"+a.path).localeCompare(b.source+":"+b.path);
test("exact native schema inventory: 18 audited editorial/global sources, 89 explicit paths without private collections",async()=>{
  const cfg=await config;
  const names=new Set<string>([...AUDITED_COLLECTIONS,...AUDITED_GLOBALS]);
  const native=[...cfg.collections,...cfg.globals].filter(c=>names.has(c.slug));
  assert.equal(native.length,18);
  const actual=native.flatMap(c=>flatten(c.slug,c.fields)).sort(byPath);
  const expected=NATIVE_ASSOCIATIONS.map(({source,path,kind,target,many})=>({source,path,kind,target,many})).sort(byPath);
  assert.deepEqual(expected,actual);
  assert.equal(expected.length,89);assert.equal(expected.filter(x=>x.kind==="relationship").length,52);assert.equal(expected.filter(x=>x.kind==="upload").length,37);
  assert.equal(new Set(expected.map(x=>x.source+":"+x.path)).size,expected.length);
  assert(!JSON.stringify(expected).includes('"target":"users"'));assert(!JSON.stringify(expected).includes('"target":"leads"'));
});
test("only explicit Place native relations, other observed connections are noncanonical hints",()=>{
 const places=NATIVE_ASSOCIATIONS.filter(a=>a.target==="places");
 assert.deepEqual(places.map(a=>a.source+":"+a.path).sort(),[
   "articles:relatedPlaces","passport-pages:places","site-settings:homeContent.sections.places"]);
 assert.equal(nativeAssociation("site-settings","homeContent.sections.places")?.meaning,"standalone-place-selection");
 assert.equal(nativeAssociation("passport-pages","places")?.meaning,"edition-selection");
 assert.equal(nativeAssociation("routes","routePoints[].place"),undefined);
 assert.equal(nativeAssociation("events","place"),undefined);assert.equal(nativeAssociation("partners","place"),undefined);
 assert.equal(nativeAssociation("routes","routePoints[].image")?.target,"media");
 assert.equal(nativeAssociation("products","relatedRoute")?.meaning,"legacy-direct");
 assert.equal(nativeAssociation("products","relatedArticle")?.meaning,"legacy-direct");
 assert(NON_CANONICAL_HINTS.some(x=>x.id==="matching-point-title-coordinates"));
 assert(NON_CANONICAL_HINTS.some(x=>x.id==="matching-venue-name"));
});
test("typed numeric IDs and explicit path only; malformed refs and repeats distinguished",()=>{
 const relation=nativeAssociation("articles","relatedPlaces")!;
 const result=diagnoseNativeAssociation(relation,{id:5,relatedPlaces:[1,{id:1},{id:"2"},{id:3,relationTo:"routes"},false],
  unrelated:{id:99},title:"Matching place title",coordinates:{lat:52.28,lng:104.28}});
 assert.deepEqual(result.refs.map(x=>[x.ref.collection,x.ref.id,x.occurrences]),[["places","1",2],["places","2",1]]);
 assert.equal(result.malformedCount,2);
 assert.equal(diagnoseNativeAssociation(relation,{relatedPlaces:5}).malformedCount,1);
 assert.equal(diagnoseNativeAssociation(relation,{title:"Same venue"}).refs.length,0);
 assert.throws(()=>diagnoseNativeAssociation({...relation,target:"routes"},{relatedPlaces:[1]}),/Unknown native association/);
 const images=diagnoseNativeAssociation(nativeAssociation("routes","routePoints[].image")!,{routePoints:[{id:"point-1",image:7},{id:"point-2",image:{id:7}}]});
 assert.deepEqual(images.refs.map(x=>[x.ref.collection,x.ref.id,x.occurrences]),[["media","7",2]]);
 assert.equal(diagnoseNativeAssociation(nativeAssociation("places","photos[].image")!,{photos:{image:7}}).malformedCount,1);
});
test("identity uses city+collection+stable ID; guest v1 numeric string semantics preserved; no arbitrary city or private collection",()=>{
 const place=canonicalCityRef("places",7)!,route=canonicalCityRef("routes","7")!;
 assert.equal(place.city,CURRENT_CITY_SCOPE);assert.equal(refKey(place),"irkutsk:places:7");
 assert.equal(sameCanonicalCityRef(place,route),false);
 assert.deepEqual(legacyGuestRef("place","7"),place);assert.equal(legacyGuestRef("place",7),null);
 for(const invalid of ["slug","07",0,-1,"9007199254740992",null])assert.equal(canonicalCityRef("places",invalid),null);
 assert.equal(canonicalCityRef("users" as CityCollection,1),null);
 assert.equal(nativeAssociation("users" as AuditSource,"media"),undefined);
});
test("public membership depends on complete index; unavailable even with stale rows never means present or absent",()=>{
 const p=canonicalCityRef("places",7)!;
 assert.equal(diagnosePublicMembership(p,{state:"ready",refs:[p]}),"present");
 assert.equal(diagnosePublicMembership(p,{state:"ready",refs:[]}),"absent-in-complete-index");
 assert.equal(diagnosePublicMembership(p,{state:"limited",refs:[]}),"unknown");
 assert.equal(diagnosePublicMembership(p,{state:"limited",refs:[p]}),"present");
 assert.equal(diagnosePublicMembership(p,{state:"unavailable",refs:[p]}),"unknown");
});
test("existing Search graph closes only over allowed public entries and does not need another graph",()=>{
 const feeds:Source[]=[
  {kind:"place",rows:[{id:7,slug:"selected-place",title:"Same title"}]},
  {kind:"article",rows:[{id:7,slug:"article-about-place",title:"Article",excerpt:"Story",status:"published",_status:"published",relatedPlaces:[7,99]}]},
  {kind:"route",rows:[{id:7,slug:"route-independent",title:"Same title",description:"Walk",status:"published"}]},
  {kind:"event",rows:[{id:8,slug:"event-hidden",title:"Hidden event",description:"Test event",status:"draft",isPast:false,relatedRoute:7}]},
 ];
 const entries=buildCatalog(feeds),article=entries.find(x=>x.id==="article:7")!;
 assert(article);assert.deepEqual(article.related,["place:7"]);
 assert.deepEqual(entries.find(x=>x.id==="place:7")?.related,["article:7"]);
 assert(!entries.some(x=>x.id==="place:99"||x.id==="event:8"));
 assert(!entries.find(x=>x.id==="route:7")?.related.includes("place:7"));
});
test("existing outbound HTTPS normalizer rejects raw local provenance, credentials and non-web URLs",()=>{
 assert.equal(normalizePublicHttpsUrl("C:\\synthetic\\DEV13-LOCAL-SOURCE-MARKER"),undefined);
 assert.equal(normalizePublicHttpsUrl("https://user:password@example.invalid"),undefined);
 assert.equal(normalizePublicHttpsUrl("file:///private"),undefined);
 assert.equal(normalizePublicHttpsUrl("https://example.invalid/dev13-credit"),"https://example.invalid/dev13-credit");
});
