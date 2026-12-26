import assert from "node:assert/strict";
import test from "node:test";
import { cardPresentationBeforeValidate } from "../payload/hooks/card-presentation";
const presentation={v:1,mediaId:11,desktop:{fit:"cover",x:50,y:70,zoom:1.5}};
const originalDoc={cover:11,cardPresentation:presentation};
const run=(data:Record<string,unknown>,prior:typeof originalDoc|undefined=originalDoc)=>
  cardPresentationBeforeValidate({data,originalDoc:prior} as Parameters<typeof cardPresentationBeforeValidate>[0]);
test("native hook preserves unrelated fields and clears old crop on replacement",async()=>{
 const data={description:"unchanged source",routePoints:[{id:"a"}]};
 assert.deepEqual(await run(data),data);
 const replacement={cover:12,description:"same",routePoints:[{id:"a"}]};
 assert.deepEqual(await run(replacement),{...replacement,cardPresentation:null});
 assert.deepEqual(await run({cover:null}),{cover:null,cardPresentation:null});
 assert.deepEqual(originalDoc,{cover:11,cardPresentation:presentation});
});
test("native hook rejects malformed or mismatched explicit crop; valid crop is retained",async()=>{
 for(const data of [{cover:12,cardPresentation:presentation},{cardPresentation:{...presentation,desktop:{fit:"cover",x:-1,y:0,zoom:1}}}]){
  await assert.rejects(async()=>run(data),(err:unknown)=>typeof err==="object"&&err!==null&&"status" in err&&err.status===400);
 }
 assert.deepEqual(await run({cardPresentation:presentation}),{cardPresentation:presentation});
 const newPresentation={...presentation,mediaId:12};
 assert.deepEqual(await run({cover:12,cardPresentation:newPresentation}),{cover:12,cardPresentation:newPresentation});
});
