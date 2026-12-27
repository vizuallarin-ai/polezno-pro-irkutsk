import { randomUUID, createHash } from "node:crypto";
import { validatePushSubscription } from "./owner-push-config.mjs";
const MAX_ATTEMPTS=4;
const MAX_BATCH=20;
export const GENERIC_PUSH_PAYLOAD=JSON.stringify({kind:"lead-inbox"});
export function deliveryTopic(row) {
 return createHash("sha256").update(String(row.lead_id)+":"+String(row.subscription_id)).digest("base64url").slice(0,32);
}
export function classifyDeliveryError(error) {
 const status=Number(error?.statusCode);
 return status===404||status===410?"gone":status===429||status===408||status>=500||!status?"temporary":"permanent";
}
/** The send callback is injected; tests never call a vendor. */
export async function drainOwnerPush(db,send,{limit=MAX_BATCH,allowedOwnerIds}={}) {
 // No implicit "all owners". The production entrypoint always passes one ID;
 // only the isolated integration fixture explicitly passes multiple synthetic IDs.
 if(!Array.isArray(allowedOwnerIds)||!allowedOwnerIds.length||allowedOwnerIds.some(id=>!Number.isSafeInteger(id)||id<=0||id>2147483647)||new Set(allowedOwnerIds).size!==allowedOwnerIds.length)return {processed:0};
 let processed=0;
 const safeLimit=Math.max(0,Math.min(MAX_BATCH,Number.isSafeInteger(limit)?limit:0));
 // Cancel devices that are no longer owner-authorized and terminalize exhausted leases.
 await db.query(`UPDATE public.owner_push_deliveries d SET state='cancelled',lease_token=NULL,lease_until=NULL
 FROM public.owner_push_subscriptions s LEFT JOIN public.users u ON u.id=s.owner_id
 WHERE d.subscription_id=s.id AND d.owner_id=s.owner_id AND d.state IN ('pending','sending')
 AND (s.revoked_at IS NOT NULL OR u.role IS DISTINCT FROM 'admin' OR NOT(d.owner_id=ANY($1::int[])))`,[allowedOwnerIds]);
 await db.query(`UPDATE public.owner_push_deliveries SET state='failed',last_error='attempts_exhausted',lease_token=NULL,lease_until=NULL
 WHERE state='sending' AND lease_until < now() AND attempts >= 4`);
 while(processed<safeLimit) {
  const token=randomUUID();
  const claimed=await db.query(`
   WITH candidate AS (
    SELECT d.lead_id,d.owner_id,d.subscription_id
    FROM public.owner_push_deliveries d JOIN public.owner_push_subscriptions s ON s.id=d.subscription_id AND s.owner_id=d.owner_id
    JOIN public.users u ON u.id=d.owner_id AND u.role='admin'
    WHERE d.attempts<4 AND s.revoked_at IS NULL AND d.owner_id=ANY($2::int[]) AND
       ((d.state='pending' AND d.next_attempt_at<=now()) OR (d.state='sending' AND d.lease_until<now()))
    ORDER BY d.next_attempt_at,d.lead_id LIMIT 1 FOR UPDATE OF d SKIP LOCKED
   )
   UPDATE public.owner_push_deliveries d SET state='sending',attempts=d.attempts+1,lease_token=$1,lease_until=now()+interval '60 seconds'
   FROM candidate c WHERE d.lead_id=c.lead_id AND d.owner_id=c.owner_id AND d.subscription_id=c.subscription_id
   RETURNING d.lead_id,d.owner_id,d.subscription_id,d.attempts`,[token,allowedOwnerIds]);
  const row=claimed.rows[0]; if(!row) break;
  if(!allowedOwnerIds.includes(row.owner_id))throw Error("Owner push eligibility mismatch");
  processed++;
  const active=await db.query(`
   SELECT s.endpoint,s.p256dh,s.auth FROM public.owner_push_subscriptions s
   JOIN public.users u ON u.id=s.owner_id AND u.role='admin'
   JOIN public.owner_push_deliveries d ON d.subscription_id=s.id AND d.owner_id=s.owner_id
   WHERE d.lead_id=$1 AND d.owner_id=$2 AND d.subscription_id=$3 AND d.lease_token=$4 AND d.state='sending' AND d.lease_until>now() AND s.revoked_at IS NULL AND d.owner_id=ANY($5::int[])`,
   [row.lead_id,row.owner_id,row.subscription_id,token,allowedOwnerIds]);
  const sub=active.rows[0];
  const validated=sub?validatePushSubscription({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}}):null;
  let outcome="cancelled",error=null;
  if(validated) {
   try {
    await send(validated,GENERIC_PUSH_PAYLOAD,{topic:deliveryTopic(row),TTL:300,urgency:"normal",timeout:10000});
    outcome="sent";
   } catch(e) { error=classifyDeliveryError(e); outcome=error==="temporary"&&row.attempts<MAX_ATTEMPTS?"pending":"failed"; }
  } else if(sub) { outcome="failed"; error="invalid_subscription"; }
  if(error==="gone"||error==="invalid_subscription"){
   // Clear device secrets on terminal subscription errors. No raw provider error or endpoint is retained in logs.
   await db.query(`UPDATE public.owner_push_subscriptions SET revoked_at=now(),endpoint=NULL,p256dh=NULL,auth=NULL WHERE id=$1 AND owner_id=$2 AND revoked_at IS NULL`,[row.subscription_id,row.owner_id]);
   await db.query(`UPDATE public.owner_push_deliveries SET state='cancelled',lease_token=NULL,lease_until=NULL WHERE subscription_id=$1 AND owner_id=$2 AND state='pending'`,[row.subscription_id,row.owner_id]);
  }
  await db.query(`UPDATE public.owner_push_deliveries SET state=$5,last_error=$6,
   next_attempt_at=now()+($7::integer * interval '1 second'),sent_at=CASE WHEN $5='sent' THEN now() ELSE sent_at END,
   lease_token=NULL,lease_until=NULL
   WHERE lead_id=$1 AND owner_id=$2 AND subscription_id=$3 AND lease_token=$4 AND state='sending' AND lease_until>now()`,
   [row.lead_id,row.owner_id,row.subscription_id,token,outcome,error,Math.min(3600,30*2**(row.attempts-1))]);
 }
 return {processed};
}
