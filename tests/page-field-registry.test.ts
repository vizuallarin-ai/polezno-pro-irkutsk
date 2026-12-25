import { strict as assert } from "node:assert";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { PUBLIC_HEADINGS } from "@/lib/public-headings-registry";
import { normalizeHeadingOverrides, visibleHeadingText, headingByDefault } from "@/lib/public-headings";
import { mediaEditorialCrop, readEditorialCrop } from "@/lib/editorial-crop";
import { PAGE_FIELD_REGISTRY, getAdminPageFields, getPageField, resolvePageFieldTarget, headingAdminLocationHint, LEGACY_FIELD_ALIASES, EDITORIAL_CROP_USAGE, type RecordSelection } from "@/lib/admin/page-field-registry";
import { PAGE_SURFACES, RETIRED_PASSPORT_HEADING_KEYS } from "@/lib/admin/page-field-locations";
const owner={id:1,role:"admin" as const,collection:"users"},editor={id:2,role:"editor" as const,collection:"users"},developer={id:3,role:"developer" as const,collection:"users"};
const article:RecordSelection={collection:"articles",id:5,slug:"historic-irkutsk",status:"published",_status:"published",publicReady:true};
const dormant=[...RETIRED_PASSPORT_HEADING_KEYS,"walks_routesidebar_01","contact_cta_12","contact_cta_13","contact_cta_25","contact_cta_26","business_businesscopy_13","business_businesscopy_26","shared_prelaunch_02","shared_prelaunch_07","shared_prelaunch_08","shared_prelaunch_10","shared_prelaunch_15","shared_prelaunch_16"];

test("all 341 legacy slots plus one migrated freshness heading are represented once, inactive is not active",()=>{
 const staticFields=PAGE_FIELD_REGISTRY.filter(f=>f.owner.kind==="global"&&f.owner.slug==="public-headings");
 assert.equal(staticFields.length,342);assert.deepEqual(staticFields.map(f=>f.id),PUBLIC_HEADINGS.map(d=>d.key));
 assert.equal(new Set(PAGE_FIELD_REGISTRY.map(f=>f.id)).size,PAGE_FIELD_REGISTRY.length);
 assert.equal(new Set(PAGE_FIELD_REGISTRY.map(f=>`${f.owner.kind}/${f.owner.slug}/${f.fieldPath}`)).size,PAGE_FIELD_REGISTRY.length);
 assert.deepEqual(staticFields.filter(f=>f.state==="inactive").map(f=>f.id).sort(),[...dormant].sort());
 for(const field of staticFields){assert.equal(field.fieldPath,field.id);assert.equal(field.type,"textarea");assert.equal(field.locale,"ru");assert.equal(field.localized,false);assert.equal(field.publication,"global-save");assert.equal(field.locations.length>0,field.state==="registered");for(const l of field.locations)assert.ok(l.section);}
});
test("every location uses a real Next page template; category and conditional contexts are explicit",()=>{
 for(const [surface,{path}] of Object.entries(PAGE_SURFACES)){
  const pathname=path.split(/[?#]/)[0].replace(/:slug|:category/g,"[slug]").replace(/\/discover\/(guest|local)/,"/discover/[audience]");
  assert.ok(existsSync(`app/(site)${pathname==="/"?"":pathname}/page.tsx`),`${surface}: ${pathname}`);
 }
 assert.equal(resolvePageFieldTarget(owner,"explore_cat_architecture_title",1)?.canonicalHref,"/explore/architecture");
 assert.equal(resolvePageFieldTarget(owner,"passport_passportexperi_12",1)?.canonicalHref,"/passport?version=child#partners");
 assert.equal(resolvePageFieldTarget(owner,"contact_chrome_02")?.canonicalHref,"/contact?intent=baikal");
 for(const [index,source] of ["home-birthday","home-hero","home-final","guest-program"].entries())assert.equal(resolvePageFieldTarget(owner,"contact_chrome_24",index)?.canonicalHref,`/contact?intent=walk&sourceBlock=${source}`);
 assert.equal(resolvePageFieldTarget(owner,"home_hero_title")?.canonicalHref,"/#hero-title");
 assert.equal(resolvePageFieldTarget(owner,"explore_slug_01")?.canonicalHref,"/explore/history");
 assert.equal(resolvePageFieldTarget(owner,"explore_contentcontinu_01",0,article)?.canonicalHref,"/explore/historic-irkutsk");
 assert.ok(headingAdminLocationHint("passport_passportexperi_12").includes("/passport?version=child#partners"));
 assert.ok(!headingAdminLocationHint("walks_routesidebar_01").includes("/map"));
});
test("existing roles and canonical ownership; metadata never contains record values or private fields",()=>{
 assert.equal(getAdminPageFields(null),null);assert.equal(getAdminPageFields({role:"invalid" as never,collection:"users",id:1}),null);
 for(const collection of ["travelers","partners",undefined]){const wrong={id:123,role:"admin" as const,collection};assert.equal(getAdminPageFields(wrong),null);assert.equal(resolvePageFieldTarget(wrong,"home_hero_title"),null);}
 assert.equal(getAdminPageFields({role:"admin",collection:"users"}),null);
 for(const user of [owner,developer])assert.equal(getAdminPageFields(user)?.length,PAGE_FIELD_REGISTRY.length);
 const accessible=getAdminPageFields(editor)!;assert.ok(accessible.some(f=>f.id==="home_hero_title"));
 for(const slug of ["site-settings","navigation"])assert.ok(!accessible.some(f=>f.owner.slug===slug));
 assert.equal(resolvePageFieldTarget(editor,"site-settings:authorPhoto"),null);
 assert.equal(accessible.length,498);assert.equal(resolvePageFieldTarget(editor,"places:title")?.editHref,"/admin/collections/places");
 assert.equal(resolvePageFieldTarget(editor,"places:title",0,{collection:"places",id:9,slug:"historic-place"})?.canonicalHref,null);
 assert.equal(resolvePageFieldTarget(null,"home_hero_title"),null);
 assert.equal(resolvePageFieldTarget(owner,"site-settings:heroTitle"),null);
 assert.equal(LEGACY_FIELD_ALIASES["site-settings:heroTitle"],"home_hero_title");
 const text=JSON.stringify(getAdminPageFields(owner));
 assert.doesNotMatch(text,/submittedBy|leadNotificationEmail|providerRawResponse|secret|password|stripePriceId|ownerContentId|sourceReference|"default":|"value":|"record":|"email":/i);
 assert.ok(!PAGE_FIELD_REGISTRY.some(f=>/(^|\.)slug$|(^|\.)status$/.test(f.fieldPath)));
 const metadata=PAGE_FIELD_REGISTRY.find(f=>f.id==="articles:seo.title")!;assert.equal(metadata.contentKind,"seo");assert.equal(metadata.fieldPath,"seo.title");
});
test("authenticated link resolver does not construct links from malicious, draft, or unresolved input",()=>{
 assert.equal(resolvePageFieldTarget(editor,"articles:title",0,article)?.editHref,"/admin/collections/articles/5");
 assert.equal(resolvePageFieldTarget(editor,"articles:title",0,article)?.canonicalHref,"/explore/historic-irkutsk");
 assert.equal(resolvePageFieldTarget(editor,"articles:title",0,{...article,status:"draft"})?.canonicalHref,null);
 assert.equal(resolvePageFieldTarget(editor,"articles:title",0,{...article,_status:"draft"})?.canonicalHref,null);
 assert.equal(resolvePageFieldTarget(editor,"articles:title",0,{...article,publicReady:undefined})?.canonicalHref,null);
 assert.equal(resolvePageFieldTarget(editor,"articles:title",0,{...article,status:"draft"})?.staffPreviewHref,"/api/preview?collection=articles&slug=historic-irkutsk");
 assert.equal(resolvePageFieldTarget(editor,"articles:title")?.editHref,"/admin/collections/articles");
 assert.equal(resolvePageFieldTarget(editor,"articles:title")?.documentSelected,false);
 for(const slug of ["https://evil.example","//evil.example","../privacy","a?x=b","a#b","foo%2Fbar","photos","history","constructor\\test","A","а"]){
  const target=resolvePageFieldTarget(owner,"articles:title",0,{...article,slug});assert.equal(target?.canonicalHref,null,slug);assert.equal(target?.staffPreviewHref,null,slug);
 }
 for(const id of ["../../users",0,-1,"1/2","1?x=y","create"]){const target=resolvePageFieldTarget(owner,"articles:title",0,{...article,id});assert.equal(target?.editHref,"/admin/collections/articles");assert.equal(target?.canonicalHref,null);assert.equal(target?.staffPreviewHref,null);}
 assert.equal(resolvePageFieldTarget(owner,"photos:title",0,{collection:"photos",id:2,slug:"photo",status:"published",moderationStatus:"pending",publicReady:true})?.canonicalHref,null);
 assert.equal(resolvePageFieldTarget(owner,"products:title",0,{collection:"products",id:2,slug:"makers",status:"published",publicReady:true})?.canonicalHref,null);
 assert.equal(resolvePageFieldTarget(owner,"passport-pages:mediaCoverage",1,{collection:"passport-pages",id:2,key:"child",status:"published",publicReady:true})?.staffPreviewHref,null);
 assert.equal(resolvePageFieldTarget(owner,"passport-pages:mediaCoverage",0,{collection:"passport-pages",id:2,key:"project",status:"draft"})?.staffPreviewHref,null);
 assert.equal(resolvePageFieldTarget(owner,"partners:stampImage",0,{collection:"partners",id:2,status:"draft"})?.staffPreviewHref,null);
 assert.equal(resolvePageFieldTarget(owner,"passport-pages:title",0,{collection:"passport-pages",id:2,key:"child",status:"published",publicReady:true})?.canonicalHref,null);
 assert.equal(resolvePageFieldTarget(owner,"passport-pages:title",1,{collection:"passport-pages",id:2,key:"child",status:"draft"})?.staffPreviewHref,"/passport-preview?version=child");
});
test("manual LF and responsive crop roundtrip remains on the existing contracts",()=>{
 const values=normalizeHeadingOverrides({home_hero_title:"Иркутск\r\nживой город",private:"never included"});assert.deepEqual(values,{home_hero_title:"Иркутск\nживой город"});
 assert.equal(visibleHeadingText(values,"home_hero_title"),"Иркутск\nживой город");
 const crop={v:1,desktop:{x:23,y:67,zoom:1.4},mobile:{x:72,y:31,zoom:2}};
 assert.deepEqual(readEditorialCrop(crop),crop);assert.equal(mediaEditorialCrop({visibility:"private",editorialCrop:crop}),undefined);
 assert.deepEqual(mediaEditorialCrop({visibility:"public",editorialCrop:crop}),crop);
 assert.equal(getPageField("media:editorialCrop")?.type,"json");assert.equal(getPageField("media:editorialCrop")?.state,"usage-required");
 assert.equal(resolvePageFieldTarget(owner,"media:editorialCrop",0,{collection:"media",id:9,visibility:"public",publicReady:true})?.canonicalHref,null);
 for(const usage of EDITORIAL_CROP_USAGE)assert.ok(getPageField(`${usage.owner}:${usage.fieldPath}`));
});
test("registry is not imported by the public client renderer",()=>{
 for(const path of ["components/cms/managed-text.tsx","lib/public-headings.ts","app/(site)/layout.tsx"]){assert.ok(!readFileSync(path,"utf8").includes("page-field-registry"));}
});

test("explicit render sources and named dictionary lookups cover the same canonical slot identities",()=>{
 const paths=["app/(site)","components"].flatMap(root=>readdirSync(root,{recursive:true}).map(String).filter(p=>/\.(tsx|ts)$/.test(p)).map(p=>`${root}/${p}`));
 const sources=paths.map(path=>({path,text:readFileSync(path,"utf8")}));
 const keys=new Set<string>(PUBLIC_HEADINGS.map(d=>d.key));
 for(const source of sources)for(const m of source.text.matchAll(/<ManagedText\s+field="([a-z0-9_]+)"/g))assert.ok(keys.has(m[1]),`Unregistered public slot ${m[1]}`);
 for(const heading of PUBLIC_HEADINGS){
  if((RETIRED_PASSPORT_HEADING_KEYS as readonly string[]).includes(heading.key)){
   const field=getPageField(heading.key);assert.equal(field?.state,"inactive");assert.deepEqual(field?.locations,[]);
   assert.equal(resolvePageFieldTarget(owner,heading.key)?.canonicalHref,null);assert.equal(resolvePageFieldTarget(owner,heading.key)?.staffPreviewHref,null);
   assert("source" in heading);assert(!readFileSync(heading.source,"utf8").includes(heading.key));continue;
  }
  if("source" in heading)assert.ok(readFileSync(heading.source,"utf8").includes(heading.key),`${heading.key} missing from ${heading.source}`);
  else if("scope" in heading)assert.equal(headingByDefault(heading.scope,heading.role,heading.default),heading.key,`Ambiguous dictionary slot ${heading.key}`);
  else assert.ok(sources.some(source=>source.text.includes(heading.key)),`No explicit source for ${heading.key}`);
 }
});
