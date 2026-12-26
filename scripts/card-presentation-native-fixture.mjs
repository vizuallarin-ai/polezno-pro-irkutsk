/** Isolated C1 route fixture. All writes are strictly synthetic on a named disposable database. */
import assert from "node:assert/strict";
import { readFile,writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import pg from "pg";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {assertDisposableDatabaseUrl,verifyRuntimeDatabaseHandshake} from "../lib/build-database-guard.ts";
import {catalogPublicMedia} from "../lib/catalog-card-media.ts";

const env=process.env,expected="irkportal_phase15_rel20261227002000c256ff",role="phase15_builder_photoc08";
const root=env.PAYLOAD_ROOT;
assert(root&&path.isAbsolute(root)&&root.endsWith("/card-c1-56ff6d9-retry/app"));
assert.equal(await readFile(path.join(root,"../.owned-card-c1"),"utf8"),"C1-local-rehearsal-v2\n");
assert.equal(env.C1_ALLOW_FIXTURE,expected);assert.equal(env.PAYLOAD_DB_PUSH,"false");
assert(!env.RESEND_API_KEY&&!env.SMTP_HOST&&!env.REVALIDATE_SECRET&&env.OWNER_PUSH_DELIVERY_ENABLED==="false");
assertDisposableDatabaseUrl(env.DATABASE_URL);
const h=await verifyRuntimeDatabaseHandshake(env.DATABASE_URL);
assert.equal(h.currentDatabase,expected);assert.equal(h.currentUser,role);assert.equal(h.isSuperuser,false);
const sql=new pg.Client({connectionString:env.DATABASE_URL});
await sql.connect();
try{
 const {rows:[counts]}=await sql.query("SELECT (SELECT count(*)::int FROM users) AS u,(SELECT count(*)::int FROM leads) AS l,(SELECT count(*)::int FROM routes WHERE slug LIKE 'c1-fixture-%') AS r,(SELECT count(*)::int FROM media WHERE filename LIKE 'c1-fixture-%') AS m");
 assert.deepEqual(counts,{u:0,l:0,r:0,m:0});
 const columns=await sql.query("SELECT table_name,column_name,data_type FROM information_schema.columns WHERE (table_name,column_name) IN (('routes','card_presentation'),('_routes_v','version_card_presentation')) ORDER BY table_name");
 assert.equal(columns.rows.length,2);assert(columns.rows.every(r=>r.data_type==="jsonb"));
}finally{await sql.end()}
const p=await getPayload({config});
try{
 const password=env.C1_USER_PASSWORD;assert(password&&password.length>=20);
 const actors={};
 for(const role of ["admin","editor","developer","coordinator"])actors[role]=await p.create({collection:"users",overrideAccess:true,context:{bypassDeleteGuards:true},data:{name:"C1 fixture "+role,email:"c1-"+role+"@example.invalid",password,role}});
 // Three generated contrasting images; no actual photos or data.
 async function image(i,visibility){
  const rgb=[{r:48,g:115,b:165},{r:176,g:66,b:55},{r:90,g:126,b:75}][i];
  const stripe=await sharp({create:{width:240,height:640,channels:3,background:{r:240,g:215,b:135}}}).png().toBuffer();
  const bytes=await sharp({create:{width:480,height:640,channels:3,background:rgb}}).composite([{input:stripe,left:240,top:0}]).png().toBuffer();
  return p.create({collection:"media",data:{alt:"C1 synthetic "+i,visibility,sourceReference:"C1-SYNTHETIC-PRIVATE-SOURCE",editorialCrop:{v:1,desktop:{x:50,y:50,zoom:1}}},overrideAccess:true,depth:0,file:{data:bytes,name:"c1-fixture-"+i+".png",mimetype:"image/png",size:bytes.length}});
 }
 const a=await image(0,"public"),b=await image(1,"public"),hidden=await image(2,"private");
 const card=(id,x=20)=>({v:1,mediaId:id,desktop:{fit:"cover",x,y:80,zoom:1.5},mobile:{fit:"contain"}});
 const create=async(s,cover,presentation)=>p.create({collection:"routes",overrideAccess:true,draft:false,depth:0,data:{title:"C1 synthetic "+s,slug:"c1-fixture-"+s,description:"Synthetic route used only to test the card framing editor.",category:"history",format:"walking",type:"free",status:"published",duration:90,cover,...(presentation?{cardPresentation:presentation}:{}),routePoints:[{title:"Synthetic stop A",lat:52.28,lng:104.28,published:true,order:1},{title:"Synthetic stop B",lat:52.29,lng:104.29,published:true,order:2}]}});
 const main=await create("main",a.id,card(a.id)),shared=await create("shared",a.id),priv=await create("private",hidden.id,card(hidden.id));
 const read=async(id,depth=0,overrideAccess=true)=>p.findByID({collection:"routes",id,depth,draft:false,overrideAccess});
 const change=(id,data,user)=>p.update({collection:"routes",id,data,user,overrideAccess:false,draft:false,depth:0});
 const initial=await read(main.id),sharedInitial=await read(shared.id),imageInitial=await p.findByID({collection:"media",id:a.id,depth:0,overrideAccess:true});
 assert.deepEqual(initial.cardPresentation,card(a.id));assert.equal(sharedInitial.cardPresentation??null,null);
 for(const user of [undefined,actors.coordinator])await assert.rejects(async()=>change(main.id,{cardPresentation:null},user));
 await assert.rejects(async()=>change(main.id,{cover:b.id,cardPresentation:card(a.id)},actors.admin));
 assert.deepEqual((await read(main.id)).cardPresentation,card(a.id));
 await change(main.id,{cardPresentation:card(a.id,40)},actors.editor);
 assert.deepEqual((await read(main.id)).cardPresentation,card(a.id,40));
 await change(main.id,{cover:b.id},actors.admin);
 let current=await read(main.id);assert.equal(current.cover,b.id);assert.equal(current.cardPresentation??null,null);
 await change(main.id,{cardPresentation:card(b.id)},actors.developer);
 assert.deepEqual((await read(main.id)).cardPresentation,card(b.id));
 await change(main.id,{cover:a.id,cardPresentation:card(a.id)},actors.admin);
 current=await read(main.id);
 assert.deepEqual(current.cardPresentation,card(a.id));assert.deepEqual(current.routePoints,initial.routePoints);
 assert.deepEqual((await read(shared.id)).cardPresentation??null,null);
 assert.deepEqual((await p.findByID({collection:"media",id:a.id,depth:0,overrideAccess:true})).editorialCrop,imageInitial.editorialCrop);
 const pub=await read(main.id,2,false),pubPrivate=await read(priv.id,2,false);
 assert.equal(catalogPublicMedia(pub.cover,pub.cardPresentation)?.presentation?.mediaId,a.id);
 assert.equal(catalogPublicMedia(pubPrivate.cover,pubPrivate.cardPresentation),undefined);
 await assert.rejects(async()=>p.findByID({collection:"media",id:hidden.id,depth:0,overrideAccess:false}));
 const evidence={main:main.id,shared:shared.id,privateRoute:priv.id,a:a.id,b:b.id,hidden:hidden.id,publicExactCrop:true,privateRenderDenied:true,roles:"owner/editor/developer allowed; anonymous/coordinator denied",coverReplacement:true,originalMediaUnchanged:true,routeStopsUnchanged:true};
 await writeFile(path.join(root,"../fixture.json"),JSON.stringify(evidence,null,2));
 console.log(JSON.stringify({status:"C1_NATIVE_FIXTURE_PASS",...evidence}));
}finally{await p.destroy()}
