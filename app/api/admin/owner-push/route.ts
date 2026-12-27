import { NextRequest } from "next/server";
import pg from "pg";
import { getPayloadClient } from "@/lib/payload";
import { roleOf, type UserWithRole } from "@/payload/roles";
import { normalizePushEndpoint, ownerPushAuthorized, ownerPushConfig, ownerPushOrigin, validatePushSubscription } from "@/lib/owner-push-config.mjs";
import { readLimitedJson } from "@/lib/leads-request-guard.mjs";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow",Vary:"Cookie, Authorization"};
const json=(body:object,status=200)=>Response.json(body,{status,headers});
async function ownerId(req:NextRequest){
 const {user}=await (await getPayloadClient()).auth({headers:req.headers});
 if(!user||user.collection!=="users"||roleOf(user as UserWithRole)!=="admin")return null;
 const id=Number(user.id); return Number.isSafeInteger(id)&&id>0?id:null;
}
function sameOrigin(req:NextRequest){
 const origin=ownerPushOrigin(process.env.NEXT_PUBLIC_SERVER_URL);
 return origin!==null&&req.headers.get("origin")===origin&&req.headers.get("content-type")?.split(";")[0]==="application/json";
}
async function connection(){
 const db=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500,statement_timeout:5000});
 await db.connect();return db;
}
export async function GET(req:NextRequest){
 try{
  const id=await ownerId(req);if(!id)return json({error:"Forbidden"},403);
  const c=ownerPushConfig();
  return json(c&&ownerPushAuthorized(c,id)?{enabled:true,publicKey:c.publicKey}:{enabled:false});
 }catch{return json({error:"Unavailable"},503);}
}
export async function POST(req:NextRequest){
 let db:pg.Client|undefined;
 try{
  if(!sameOrigin(req))return json({error:"Forbidden"},403);
  const id=await ownerId(req);if(!id)return json({error:"Forbidden"},403);
  const config=ownerPushConfig();if(!config)return json({error:"Push disabled"},503);
  if(!ownerPushAuthorized(config,id))return json({error:"Forbidden"},403);
  const raw=await readLimitedJson(req,8192).catch(()=>null);
    // Read-only device confirmation uses POST to keep endpoint out of URL/history.
  // It never registers a device or trusts a locally cached browser subscription.
  if(raw&&typeof raw==="object"&&(raw as {action?:unknown}).action==="status"){
   const endpoint=normalizePushEndpoint((raw as {endpoint?:unknown}).endpoint);if(!endpoint)return json({error:"Invalid subscription"},400);
   db=await connection();
   const present=await db.query(`SELECT 1 FROM public.owner_push_subscriptions s JOIN public.users u ON u.id=s.owner_id AND u.role='admin'
     WHERE s.owner_id=$1 AND s.endpoint=$2 AND s.revoked_at IS NULL`,[id,endpoint]);
   return json({active:present.rowCount===1});
  }
  if(raw&&typeof raw==="object"&&Object.hasOwn(raw,"action"))return json({error:"Invalid action"},400);
  const sub=validatePushSubscription(raw);if(!sub)return json({error:"Invalid subscription"},400);
  db=await connection();
    // The pilot is intentionally single-device. Serialize enrollment against
  // other enrollments and native logout/demotion, then recheck actual session.
  await db.query("BEGIN");
  const locked=await db.query("SELECT id FROM public.users WHERE id=$1 AND role='admin' FOR UPDATE",[id]);
  if(locked.rowCount!==1||await ownerId(req)!==id){await db.query("ROLLBACK");return json({error:"Forbidden"},403);}
  const result=await db.query(`INSERT INTO public.owner_push_subscriptions (owner_id,endpoint,p256dh,auth)
   SELECT id,$2,$3,$4 FROM public.users WHERE id=$1 AND role='admin'
   AND NOT EXISTS(SELECT 1 FROM public.owner_push_subscriptions WHERE owner_id=$1 AND revoked_at IS NULL AND endpoint<>$2)
   ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth
   WHERE owner_push_subscriptions.owner_id=$1 AND owner_push_subscriptions.revoked_at IS NULL
   RETURNING id`,[id,sub.endpoint,sub.keys.p256dh,sub.keys.auth]);
  if(result.rowCount!==1){await db.query("ROLLBACK");return json({error:"Subscription unavailable"},409);}
  await db.query("COMMIT");
  return json({ok:true});
 }catch{return json({error:"Unavailable"},503);}finally{await db?.end().catch(()=>undefined);}
}
export async function DELETE(req:NextRequest){
 let db:pg.Client|undefined;
 try{
  if(!sameOrigin(req))return json({error:"Forbidden"},403);
  const id=await ownerId(req);if(!id)return json({error:"Forbidden"},403);
  const body=await readLimitedJson(req,8192).catch(()=>null) as {endpoint?:unknown}|null;
  const endpoint=normalizePushEndpoint(body?.endpoint);if(!endpoint)return json({error:"Invalid subscription"},400);
  db=await connection();
  // Idempotent and owner-scoped. Erases endpoint and keys; pending/in-flight jobs are cancelled.
  await db.query(`WITH revoked AS (
   UPDATE public.owner_push_subscriptions s SET endpoint=NULL,p256dh=NULL,auth=NULL,revoked_at=now()
   FROM public.users u WHERE u.id=s.owner_id AND u.role='admin' AND s.owner_id=$1 AND s.endpoint=$2 AND s.revoked_at IS NULL RETURNING s.id
  ) UPDATE public.owner_push_deliveries d SET state='cancelled',lease_token=NULL,lease_until=NULL
   WHERE d.owner_id=$1 AND d.subscription_id IN(SELECT id FROM revoked) AND d.state IN ('pending','sending')`,[id,endpoint]);
  return json({ok:true});
 }catch{return json({error:"Unavailable"},503);}finally{await db?.end().catch(()=>undefined);}
}
