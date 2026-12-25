import test from "node:test";
import assert from "node:assert/strict";
import {partnerCompleteness,passportLinkFormat,passportMediaReadiness,passportEditionCompleteness,passportSetReadiness} from "../lib/admin/passport-readiness-model";
import {canReadPassportReadiness,parsePassportQuery} from "../lib/admin/passport-readiness";
test("native partner publication distinct from edition/check completeness, no raw contact values",()=>{
 const p=partnerCompleteness({status:"published",adult:false,child:false,latitude:0,longitude:0,stampConditions:"Synthetic conditions",url:"https://example.invalid/marker"});
 assert.equal(p.edition,"none");assert.equal(p.coordinates,"zero-pair");assert.equal(p.fields.length,8);
 assert.equal(p.fields.find(f=>f.key==="stampConditions")?.recorded,true);
 assert.equal(p.fields.find(f=>f.key==="openingHours")?.recorded,false);
 assert.equal(p.linkFormat,"https");assert(!JSON.stringify(p).includes("marker"));assert(!JSON.stringify(p).includes("Synthetic conditions"));
 assert.equal(partnerCompleteness({adult:true,child:true,latitude:52}).edition,"both");
 assert.equal(partnerCompleteness({adult:true,child:true,latitude:52}).coordinates,"partial");
});
test("link format only, no reachability or stock promise",()=>{
 assert.equal(passportLinkFormat("https://example.invalid"),"https");
 assert.equal(passportLinkFormat("https://a:b@example.invalid"),"other");
 assert.equal(passportLinkFormat("/contact"),"relative");
 assert.equal(passportLinkFormat("//example.invalid"),"other");
 assert.equal(passportLinkFormat("http://example.invalid"),"http");
 assert.equal(passportLinkFormat(null),"missing");
 const edition=passportEditionCompleteness({rules:"Sample",purchaseText:"Ask owner",purchaseUrl:"https://example.invalid"});
 assert.equal(edition.rulesRecorded,true);assert.equal(edition.purchaseTextRecorded,true);assert.equal(edition.purchaseLinkFormat,"https");
 assert(!Object.hasOwn(edition,"availability"));
});
test("existing passport key and media gate, disabled and limited states separate",()=>{
 const project={key:"project",status:"published"},adult={key:"adult",status:"published"},child={key:"child",status:"published"};
 assert.equal(passportSetReadiness([project,adult],false),false);
 assert.equal(passportSetReadiness([project,adult,child],false),true);
 assert.equal(passportSetReadiness([project,adult,child],true),null);
 const items=[{status:"published",title:"Synthetic",outlet:"Sample",url:"https://example.invalid",type:"article"},{status:"published",title:"",outlet:"Sample",url:"https://example.invalid",type:"video"},{status:"draft",title:"Draft",outlet:"Sample",url:"https://example.invalid",type:"article"}];
 assert.deepEqual(passportMediaReadiness(false,items),{enabled:false,checked:3,published:2,eligible:1,visibleByExistingGate:0,limited:false});
 assert.equal(passportMediaReadiness(true,items).visibleByExistingGate,1);
});
test("private role and strict query",()=>{
 for(const role of ["admin","editor","developer"] as const)assert(canReadPassportReadiness({id:1,collection:"users",role}));
 assert(!canReadPassportReadiness({id:1,collection:"users",role:"coordinator"}));
 assert(!canReadPassportReadiness(null));
 assert.deepEqual(parsePassportQuery(new URLSearchParams("id=12")),{page:1,id:12});
 assert.equal(parsePassportQuery(new URLSearchParams("id=12&page=2")),null);
 assert.equal(parsePassportQuery(new URLSearchParams("city=other")),null);
});

