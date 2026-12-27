import { APIError,type PayloadRequest } from "payload";
import {sql} from "drizzle-orm";
import {ownerPushConfig} from "@/lib/owner-push-config.mjs";

/** Pilot intentionally has no session-to-device schema. On any successful CMS
 * logout/role demotion of the one configured owner, revoke ALL that owner's
 * push devices in the native Payload transaction. No effect on other owners,
 * no effect while the pilot ID is unconfigured. Never fall back to a pooled
 * connection outside the transaction. */
export async function revokePilotOwnerPush(req:PayloadRequest,id:unknown) {
 const pilot=ownerPushConfig()?.ownerId??null;
 if(pilot===null||Number(id)!==pilot)return;
 const txId=await req.transactionID;
 const adapter=req.payload.db as unknown as {sessions?:Record<string,{db?:{execute:(query:ReturnType<typeof sql>)=>Promise<unknown>}}>};
 const tx=txId==null?undefined:adapter.sessions?.[String(txId)]?.db;
 if(!tx||typeof tx.execute!=="function")throw new APIError("Owner push revocation unavailable",503,{},true);
 try{
  await tx.execute(sql`SELECT id FROM public.users WHERE id=${pilot} FOR UPDATE`);
  await tx.execute(sql`WITH revoked AS (
    UPDATE public.owner_push_subscriptions SET endpoint=NULL,p256dh=NULL,auth=NULL,revoked_at=now()
    WHERE owner_id=${pilot} AND revoked_at IS NULL RETURNING id
  ) UPDATE public.owner_push_deliveries d SET state='cancelled',lease_token=NULL,lease_until=NULL
    WHERE d.owner_id=${pilot} AND d.subscription_id IN(SELECT id FROM revoked) AND d.state IN ('pending','sending')`);
 }catch{throw new APIError("Owner push revocation unavailable",503,{},true);}
}
