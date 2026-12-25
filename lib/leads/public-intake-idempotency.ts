import {createHash,createHmac,timingSafeEqual} from "node:crypto";
import pg from "pg";
export const IDEMPOTENCY_HEADER="Idempotency-Key";
export type IntakeIdentity={key:string;fingerprint:string};
export class IntakeError extends Error {constructor(public status:400|409|410|503){super("Intake request rejected");}}
export type SavedLead={id:string|number;createdAt?:unknown};
export type IntakeResult={lead:SavedLead;idempotency:"created"|"replayed"|"legacy"};
// Canonicalise the exact logical JSON body (object key order is not significant).
// Form timing + honeypot fields are transient security signals, not customer data.
function ordered(value:unknown,depth=0):unknown{
 if(depth>32)throw new IntakeError(400);
 if(Array.isArray(value))return value.map(v=>ordered(v,depth+1));
 if(value!==null&&typeof value==="object")return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,ordered(v,depth+1)]));
 return value;
}
export function intakeIdentity(token:string|null,body:Record<string,unknown>,referer:string|null):IntakeIdentity|null{
 if(token===null)return null; // old callers remain supported, no deduplication claim.
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(token))throw new IntakeError(400);
 const canonicalToken=token.toLowerCase();
 const { _hp: ignoredHoneypot, _formStartedAt: ignoredTiming, ...logical }=body;
 void ignoredHoneypot;void ignoredTiming;
 const canonical=JSON.stringify(ordered({v:1,body:logical,referer}));
 return {
  key:createHash("sha256").update(canonicalToken).digest("hex"),
  // The random client token is the secret HMAC key; never persist it or the raw body.
  fingerprint:createHmac("sha256",canonicalToken).update(canonical).digest("hex"),
 };
}
function equivalent(a:string,b:string){return a.length===64&&b.length===64&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));}
export async function persistIntakeOnce(identity:IntakeIdentity|null,create:(fields:{publicSubmissionKey?:string;publicSubmissionFingerprint?:string})=>Promise<SavedLead>,beforeCreate?:()=>Promise<void>):Promise<IntakeResult>{
 if(!identity){await beforeCreate?.();return {lead:await create({}),idempotency:"legacy"};}
 let client:pg.Client|undefined;
 try{
  client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:2500,statement_timeout:8000});
  await client.connect();
  await client.query("BEGIN");
  // No PII in the lock key; one transaction-scoped lock per logical token
  // across all server processes. The ledger PK is still the final DB guarantee.
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[identity.key]);
  const read=async()=>{
   const {rows}=await client!.query("SELECT lead_id,fingerprint FROM public.public_lead_intake WHERE submission_key=$1",[identity.key]);return rows[0] as {lead_id:number|null;fingerprint:string}|undefined;
  };
  const replay=(row:{lead_id:number|null;fingerprint:string}):IntakeResult=>{
   if(!equivalent(row.fingerprint,identity.fingerprint))throw new IntakeError(409);
   // A deliberately deleted lead cannot be re-created by a stale retry.
   if(row.lead_id===null)throw new IntakeError(410);
   return {lead:{id:row.lead_id},idempotency:"replayed"};
  };
  const existing=await read();if(existing){const result=replay(existing);await client.query("COMMIT");return result;}
  const trigger=await client.query("SELECT 1 FROM pg_trigger WHERE tgrelid='public.leads'::regclass AND tgname='public_lead_intake_on_insert' AND tgenabled IN ('O','A') AND tgtype=5 AND NOT tgisinternal");
  if(trigger.rowCount!==1)throw new IntakeError(503);
  const uniqueness=await client.query("SELECT 1 FROM pg_constraint WHERE conrelid='public.public_lead_intake'::regclass AND contype='p' AND convalidated AND pg_get_constraintdef(oid)='PRIMARY KEY (submission_key)'");
  if(uniqueness.rowCount!==1)throw new IntakeError(503);
  // New-write validation runs after existing receipt lookup; exact replays never revalidate a closed event.
  await beforeCreate?.();
  let lead:SavedLead;
  try{lead=await create({publicSubmissionKey:identity.key,publicSubmissionFingerprint:identity.fingerprint});}
  catch{
   // If the insert committed but the caller lost its result, the durable ledger
   // already contains the winning lead. Otherwise the same key is retryable.
   const committed=await read();
   if(committed){const result=replay(committed);await client.query("COMMIT");return result;}
   throw new IntakeError(503);
  }
  const recorded=await read();
  if(!recorded||Number(recorded.lead_id)!==Number(lead.id)||!equivalent(recorded.fingerprint,identity.fingerprint))throw new IntakeError(503);
  await client.query("COMMIT");
  return {lead,idempotency:"created"};
 }catch(err){await client?.query("ROLLBACK").catch(()=>undefined);throw err instanceof IntakeError?err:new IntakeError(503);}
 finally{await client?.end().catch(()=>undefined);}
}
