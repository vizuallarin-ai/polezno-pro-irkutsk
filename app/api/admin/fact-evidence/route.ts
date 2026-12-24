import {NextRequest} from "next/server";
import pg from "pg";
import {getPayloadClient} from "@/lib/payload";
import {roleOf,type UserWithRole} from "@/payload/roles";
import {factTarget,factRef} from "@/lib/admin/fact-evidence-contract";
import {parseReviewCommand} from "@/lib/admin/fact-review-policy";
import {FactRejected,listFactTargets,listFactDue,readFactEvidence,saveFactEvidence,type FactActor} from "@/lib/admin/fact-evidence";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const json=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"}});
async function actor(req:NextRequest):Promise<FactActor|null>{
 const {user}=await (await getPayloadClient()).auth({headers:req.headers});
 const p=user as (UserWithRole&{collection?:unknown})|null,role=roleOf(p),id=Number(p?.id);
 return p?.collection==="users"&&(role==="admin"||role==="editor"||role==="developer")&&Number.isSafeInteger(id)&&id>0?{id,role}:null;
}
async function connect(){const c=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500,statement_timeout:5000});await c.connect();return c;}
function error(e:unknown){const status=e instanceof FactRejected?e.status:503;return json({error:status===409?"Факт или версия изменились. Обновите карточку.":status===404?"Объект не найден.":status===403?"Недостаточно прав.":status===400?"Неверные данные проверки.":"Журнал фактов временно недоступен."},status);}
function safePage(value:string|null){if(value===null)return 1;if(!/^[1-9]\d{0,2}$/u.test(value))return null;const p=Number(value);return p<=500?p:null;}
function validParams(q:URLSearchParams,allowed:string[]){const keys=[...q.keys()];return new Set(keys).size===keys.length&&keys.every(x=>allowed.includes(x));}
function expectedOrigin(req:NextRequest):string|null{
 const raw=process.env.NEXT_PUBLIC_SERVER_URL?.trim();
 try{if(raw){const u=new URL(raw);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.origin:null;}
 if(process.env.NODE_ENV==="development"&&["localhost","127.0.0.1"].includes(req.nextUrl.hostname))return req.nextUrl.origin;
 }catch{}return null;
}
export async function GET(req:NextRequest){
 let c:pg.Client|undefined;
 try{
  const a=await actor(req);if(!a)return json({error:"Недостаточно прав."},403);
  const q=req.nextUrl.searchParams,mode=q.get("mode");
  if(mode==="due"){
   const page=safePage(q.get("page"));if(!page||!validParams(q,["mode","page"]))return json({error:"Неверные параметры."},400);
   c=await connect();return json(await listFactDue(c,a,page));
  }
  if(mode==="targets"){
   const target=factTarget(q.get("target")),page=safePage(q.get("page")),search=(q.get("q")||"").trim();
   if(!target||!page||search.length>100||!validParams(q,["mode","target","page","q"]))return json({error:"Неверные параметры."},400);
   c=await connect();return json(await listFactTargets(c,a,target,search,page));
  }
  const ref=factRef(q.get("target"),q.get("targetId"),q.get("fieldKey"));
  if(mode!=="detail"||!ref||!validParams(q,["mode","target","targetId","fieldKey"]))return json({error:"Неверные параметры."},400);
  c=await connect();return json(await readFactEvidence(c,a,ref));
 }catch(e){return error(e);}finally{await c?.end().catch(()=>undefined);}
}
export async function POST(req:NextRequest){
 let c:pg.Client|undefined;
 try{
  const expected=expectedOrigin(req);
  if(!expected||req.headers.get("origin")!==expected||req.headers.get("content-type")?.split(";")[0]!=="application/json")return json({error:"Недостаточно прав."},403);
  const a=await actor(req);if(!a||a.role==="developer")return json({error:"Недостаточно прав."},403);
  const body=await req.text();if(body.length>16000)return json({error:"Слишком большой запрос."},413);
  let input:unknown;try{input=JSON.parse(body);}catch{return json({error:"Неверные данные проверки."},400);}
  const cmd=parseReviewCommand(input);if(!cmd)return json({error:"Неверные данные проверки."},400);
  c=await connect();return json(await saveFactEvidence(c,a,cmd));
 }catch(e){return error(e);}finally{await c?.end().catch(()=>undefined);}
}
