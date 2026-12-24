import {NextRequest} from "next/server";
import pg from "pg";
import {getPayloadClient} from "@/lib/payload";
import {roleOf,type UserWithRole} from "@/payload/roles";
import {FactRejected,type FactActor} from "@/lib/admin/fact-evidence";
import {parseTaskCommand,TASK_STATES,taskBigId,taskTarget,type TaskState} from "@/lib/admin/editor-task-contract";
import {listEditorTasks,readEditorTask,listEditorTaskStaff,listEditorTaskTargets,runEditorTaskCommand} from "@/lib/admin/editor-tasks";
import {listEditorialSignals} from "@/lib/admin/editorial-signals";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const json=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"}});
async function actor(req:NextRequest):Promise<FactActor|null>{
 const {user}=await (await getPayloadClient()).auth({headers:req.headers});
 const p=user as (UserWithRole&{collection?:unknown})|null,role=roleOf(p),id=Number(p?.id);
 return p?.collection==="users"&&(role==="admin"||role==="editor"||role==="developer")&&Number.isSafeInteger(id)&&id>0?{id,role}:null;
}
async function connect(){const c=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500,statement_timeout:5000});await c.connect();return c;}
function error(e:unknown){const status=e instanceof FactRejected?e.status:503;return json({error:status===409?"Задача, сохранённый материал или доказательство изменились, либо переход недоступен. Обновите карточку; при факте нужна отдельная проверка.":status===404?"Запись не найдена или недоступна.":status===403?"Недостаточно прав.":status===400?"Неверные данные задачи или недоступный сотрудник.":"Редакционная очередь временно недоступна."},status);}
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
  const q=req.nextUrl.searchParams,mode=q.get("mode")||"list";
  if(mode==="list"){
   const page=safePage(q.get("page")),state=q.get("state")||"active",mine=q.get("mine");
   if(!page||!validParams(q,["mode","page","state","mine"])||!(["active","all",...TASK_STATES] as string[]).includes(state)||(mine!==null&&mine!=="1"))return json({error:"Неверные параметры."},400);
   c=await connect();return json(await listEditorTasks(c,a,page,state as TaskState|"active"|"all",mine==="1"));
  }
  if(mode==="detail"){
   const id=taskBigId(q.get("id"));if(!id||!validParams(q,["mode","id"]))return json({error:"Неверные параметры."},400);
   c=await connect();return json(await readEditorTask(c,a,id));
  }
  if(mode==="targets"){
   const target=taskTarget(q.get("target")),page=safePage(q.get("page")),search=(q.get("q")||"").trim();
   if(!target||!page||search.length>100||!validParams(q,["mode","target","page","q"]))return json({error:"Неверные параметры."},400);
   c=await connect();return json(await listEditorTaskTargets(c,a,target,search,page));
  }
  if(mode==="signals"&&validParams(q,["mode"])){c=await connect();return json(await listEditorialSignals(c,a));}
  if(mode==="staff"&&validParams(q,["mode"])){c=await connect();return json(await listEditorTaskStaff(c,a));}
  return json({error:"Неверные параметры."},400);
 }catch(e){return error(e);}finally{await c?.end().catch(()=>undefined);}
}
export async function POST(req:NextRequest){
 let c:pg.Client|undefined;
 try{
  const expected=expectedOrigin(req);
  if(!expected||req.headers.get("origin")!==expected||req.headers.get("content-type")?.split(";")[0]!=="application/json")return json({error:"Недостаточно прав."},403);
  const a=await actor(req);if(!a||a.role==="developer")return json({error:"Недостаточно прав."},403);
  const body=await req.text();if(body.length>8000)return json({error:"Слишком большой запрос."},413);
  let input:unknown;try{input=JSON.parse(body);}catch{return json({error:"Неверные данные задачи."},400);}
  const cmd=parseTaskCommand(input);if(!cmd)return json({error:"Неверные данные задачи."},400);
  c=await connect();return json(await runEditorTaskCommand(c,a,cmd));
 }catch(e){return error(e);}finally{await c?.end().catch(()=>undefined);}
}
