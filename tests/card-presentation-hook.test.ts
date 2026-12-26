import assert from "node:assert/strict";
import test from "node:test";
import { captureCardPresentationWrite, cardPresentationBeforeValidate, redactPrivateCardPresentation, protectCardPresentationQueries } from "../payload/hooks/card-presentation";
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
test("beforeOperation distinguishes implicit merged prior crop from explicit stale input",async()=>{
 const context={};const req={context};
 const args=(data:Record<string,unknown>)=>({args:{data},operation:"update",req}) as Parameters<typeof captureCardPresentationWrite>[0];
 const merged={cover:12,cardPresentation:presentation};
 await captureCardPresentationWrite(args({cover:12}));
 assert.deepEqual(await cardPresentationBeforeValidate({data:merged,originalDoc,req} as unknown as Parameters<typeof cardPresentationBeforeValidate>[0]),{cover:12,cardPresentation:null});
 await captureCardPresentationWrite(args(merged));
 await assert.rejects(async()=>cardPresentationBeforeValidate({data:merged,originalDoc,req} as unknown as Parameters<typeof cardPresentationBeforeValidate>[0]),(err:unknown)=>typeof err==="object"&&err!==null&&"status" in err&&err.status===400);
});

test("public read redacts private and unpopulated frame, staff retains exact editing data",async()=>{
 const pub={id:1,cover:{id:11,visibility:"public"},cardPresentation:presentation};
 const read=(doc:Record<string,unknown>,req:Record<string,unknown>,overrideAccess=false)=>redactPrivateCardPresentation({doc,req,overrideAccess} as unknown as Parameters<typeof redactPrivateCardPresentation>[0]);
 assert.deepEqual(await read(pub,{user:null,payloadAPI:"REST"}),pub);
 for(const cover of [11,null,{id:11,visibility:"private"},{id:12,visibility:"public"}]){
  const doc={...pub,cover};assert.deepEqual(await read(doc,{user:null,payloadAPI:"REST"}),{...doc,cardPresentation:null});
  assert.deepEqual(await read(doc,{user:{role:"editor"},payloadAPI:"REST"}),doc);
 }
});

test("excursion crop cannot be a public filter, sort or distinct oracle",async()=>{
 const invoke=(operation:string,args:Record<string,unknown>,user:unknown=null)=>protectCardPresentationQueries({operation,args,req:{user,payloadAPI:"REST"}} as unknown as Parameters<typeof protectCardPresentationQueries>[0]);
 for(const [operation,args] of [["read",{where:{and:[{title:{equals:"Public"}},{"cardPresentation.mediaId":{equals:11}}]}}],["count",{where:{cardPresentation:{equals:null}}}],["read",{sort:"title,-cardPresentation"}],["readDistinct",{field:"cardPresentation"}]] as const) {
 await assert.rejects(async()=>invoke(operation,args),e=>typeof e==="object"&&e!==null&&"status" in e&&e.status===403);
 assert.deepEqual(await invoke(operation,args,{role:"admin"}),args);
 }
 const safe={where:{status:{equals:"published"}},sort:"title"};assert.deepEqual(await invoke("read",safe),safe);
});
