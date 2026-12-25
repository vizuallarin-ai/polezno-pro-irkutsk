import {NextRequest} from "next/server";
import pg from "pg";
import {getPayloadClient} from "@/lib/payload";
import {roleOf,type UserWithRole} from "@/payload/roles";
import {confirmCrmActor,parseCrmCommand,runCrmCommand,CrmRejected,type CrmActor} from "@/lib/leads/coordinator";
import {ownerContextMatches} from "@/lib/leads/owner-today";
import {missingCrmPrecondition} from "@/lib/leads/command-contract";
import {parseCrmReadQuery} from "@/lib/leads/queue-contract";
import {readCrmQueue,readCrmDetail} from "@/lib/leads/queue-read";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const json=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization, X-Owner-Control-Actor, X-Owner-Control-Summary"}});
async function actor(req:NextRequest):Promise<CrmActor|null>{
 const {user}=await (await getPayloadClient()).auth({headers:req.headers});
 const p=user as (UserWithRole&{collection?:unknown})|null;const role=roleOf(p);const id=Number(p?.id);
 return p?.collection==="users"&&(role==="admin"||role==="coordinator")&&Number.isSafeInteger(id)&&id>0&&ownerContextMatches(req.headers.get("x-owner-control-actor"),role,id)?{id,role}:null;
}
async function connect(){const c=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500,statement_timeout:5000});await c.connect();return c;}
export async function GET(req:NextRequest){
 let c:pg.Client|undefined;
 try{
  const a=await actor(req);if(!a)return json({error:"Forbidden"},403);
  const query=parseCrmReadQuery(req.nextUrl.searchParams,a.role);if(!query)return json({error:"Invalid query"},400);
  const summary=req.headers.get("x-owner-control-summary")==="1";
  if(summary&&(query.mode!=="queue"||a.role!=="admin"||!req.headers.has("x-owner-control-actor")))return json({error:"Forbidden"},403);
  c=await connect();await c.query("BEGIN");await confirmCrmActor(c,a,true);
  if(query.mode==="detail"){
   const detail=await readCrmDetail(c,a,query.leadId,query.historyPage);await c.query("COMMIT");
   return detail?json(detail):json({error:"Not found"},404);
  }
  const data=await readCrmQueue(c,a,query.filters);await c.query("COMMIT");
  if(summary)return json({role:data.role,totals:data.totals});
  return json(data);
 }catch(e){return json({error:"CRM unavailable"},e instanceof CrmRejected?e.status:503);}
 finally{await c?.end().catch(()=>undefined);}
}
export async function POST(req:NextRequest){
 let c:pg.Client|undefined;
 try{
  const expected=new URL(process.env.NEXT_PUBLIC_SERVER_URL||req.nextUrl.origin).origin;
  if(req.headers.get("origin")!==expected||req.headers.get("content-type")?.split(";")[0]!=="application/json")return json({error:"Forbidden"},403);
  const a=await actor(req);if(!a)return json({error:"Forbidden"},403);
  const body:unknown=await req.json().catch(()=>null);
  if(missingCrmPrecondition(body))return json({error:"Refresh required"},428);
  const cmd=parseCrmCommand(body);if(!cmd)return json({error:"Invalid command"},400);
  c=await connect();const result=await runCrmCommand(c,a,cmd);return json({ok:true,...result});
 }catch(e){return json({error:"CRM command failed"},e instanceof CrmRejected?e.status:503);}
 finally{await c?.end().catch(()=>undefined);}
}
