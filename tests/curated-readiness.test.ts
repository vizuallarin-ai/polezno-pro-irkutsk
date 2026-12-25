import test from "node:test";
import assert from "node:assert/strict";
import {classifyCuratedRef,canReadCurated} from "../lib/admin/curated-readiness";
import {canonicalCityRef,type PublicTargetIndex} from "../lib/admin/city-association-contract";
const place=canonicalCityRef("places",1)!;
const route=canonicalCityRef("routes",1)!;
const record={ref:place,label:"Synthetic",status:"catalog"};
const full:PublicTargetIndex={state:"ready",refs:[route]};
test("typed numeric collision and source eligibility distinguish edition-only from standalone catalogue",()=>{
 const base={ref:place,record,readFailed:false,index:full,meaning:"edition-selection" as const,sourcePublic:true};
 assert.equal(classifyCuratedRef(base),"edition-only");
 assert.equal(classifyCuratedRef({...base,sourcePublic:false}),"not-in-catalog");
 assert.equal(classifyCuratedRef({...base,meaning:"standalone-place-selection"}),"not-in-catalog");
 assert.equal(classifyCuratedRef({...base,index:{state:"ready",refs:[route,place]}}),"catalog-present");
});
test("missing and partial membership remain distinct from known absence",()=>{
 const base={ref:place,record,readFailed:false,index:full,meaning:"edition-selection" as const,sourcePublic:true};
 assert.equal(classifyCuratedRef({...base,record:null}),"unresolved");
 assert.equal(classifyCuratedRef({...base,readFailed:true}),"unknown");
 assert.equal(classifyCuratedRef({...base,index:{state:"limited",refs:[route]}}),"unknown");
 assert.equal(classifyCuratedRef({...base,index:{state:"limited",refs:[place]}}),"catalog-present");
});
test("curation private role gate",()=>{
 for(const role of ["admin","editor","developer"] as const)assert(canReadCurated({id:1,collection:"users",role}));
 assert(!canReadCurated({id:1,collection:"users",role:"coordinator"}));
 assert(!canReadCurated({id:1,collection:"other",role:"admin"}));
 assert(!canReadCurated(null));
});

