import {NextRequest} from "next/server";
import pg from "pg";
import {getPayloadClient} from "@/lib/payload";
import {roleOf,type UserWithRole} from "@/payload/roles";
import {confirmCrmActor,parseCrmCommand,runCrmCommand,CrmRejected,type CrmActor} from "@/lib/leads/coordinator";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const json=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"}});
async function actor(req:NextRequest):Promise<CrmActor|null>{
 const {user}=await (await getPayloadClient()).auth({headers:req.headers});
 const p=user as (UserWithRole&{collection?:unknown})|null;const role=roleOf(p);const id=Number(p?.id);
 return p?.collection==="users"&&(role==="admin"||role==="coordinator")&&Number.isSafeInteger(id)&&id>0?{id,role}:null;
}
async function connect(){const c=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500,statement_timeout:5000});await c.connect();return c;}
export async function GET(req:NextRequest){
 let c:pg.Client|undefined;
 try{
  const a=await actor(req);if(!a)return json({error:"Forbidden"},403);
  c=await connect();await c.query("BEGIN");await confirmCrmActor(c,a,true);
  const leadId=req.nextUrl.searchParams.get("leadId");
  if(leadId!==null){
   const id=Number(leadId);if(!Number.isSafeInteger(id)||id<=0)return json({error:"Invalid lead"},400);
   const {rows}=await c.query(`SELECT l.id,l.name,l.contact,l.email,l.phone,l.message,l.status,l.request_type,l.next_contact_at,l.created_at,a.coordinator_id FROM public.leads l LEFT JOIN public.crm_lead_assignments a ON a.lead_id=l.id WHERE l.id=$1 AND ($2='admin' OR a.coordinator_id=$3)`,[id,a.role,a.id]);
   if(!rows.length)return json({error:"Not found"},404);
   const history=await c.query("SELECT id::text,actor_id,kind,coordinator_id,next_contact_at,created_at FROM public.crm_lead_activity WHERE lead_id=$1 ORDER BY id DESC LIMIT 100",[id]);
   return json({lead:rows[0],history:history.rows});
  }
  // Single-city Irkutsk MVP, explicit owner provisioning only. Unclaimed queue
  // exposes only request type/time/status. Assigned details are fetched singly.
  const {rows}=await c.query(`SELECT l.id,l.status,l.request_type,l.next_contact_at,l.created_at,a.coordinator_id,
 CASE WHEN $1='admin' OR a.coordinator_id=$2 THEN l.name ELSE NULL END AS name
 FROM public.leads l LEFT JOIN public.crm_lead_assignments a ON a.lead_id=l.id
 WHERE ($1='admin' OR a.coordinator_id=$2 OR (a.coordinator_id IS NULL AND l.status NOT IN ('closed','declined','spam')))
 ORDER BY (l.status IN ('closed','declined','spam')),l.created_at DESC,l.id DESC LIMIT 50`,[a.role,a.id]);
  const coordinators=a.role==="admin"?(await c.query("SELECT id, name FROM public.users WHERE role::text='coordinator' ORDER BY id LIMIT 50")).rows:[];
  return json({role:a.role,actorId:a.id,scope:"irkutsk-single-city",leads:rows,coordinators});
 }catch(e){return json({error:"CRM unavailable"},e instanceof CrmRejected?e.status:503);}
 finally{await c?.end().catch(()=>undefined);}
}
export async function POST(req:NextRequest){
 let c:pg.Client|undefined;
 try{
  const expected=new URL(process.env.NEXT_PUBLIC_SERVER_URL||req.nextUrl.origin).origin;
  if(req.headers.get("origin")!==expected||req.headers.get("content-type")?.split(";")[0]!=="application/json")return json({error:"Forbidden"},403);
  const a=await actor(req);if(!a)return json({error:"Forbidden"},403);
  const cmd=parseCrmCommand(await req.json().catch(()=>null));if(!cmd)return json({error:"Invalid command"},400);
  c=await connect();await runCrmCommand(c,a,cmd);return json({ok:true});
 }catch(e){return json({error:"CRM command failed"},e instanceof CrmRejected?e.status:503);}
 finally{await c?.end().catch(()=>undefined);}
}

