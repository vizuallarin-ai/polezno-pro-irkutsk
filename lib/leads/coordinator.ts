import type { Client } from "pg";
export type CrmActor = {id:number;role:"admin"|"coordinator"};
export type CrmCommand = {leadId:number;kind:"claim"|"assign"|"follow_up"|"decline"|"withdraw";coordinatorId?:number;nextContactAt?:string};
export class CrmRejected extends Error { constructor(public status:number){super("CRM command rejected");} }
const validId=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
export function parseCrmCommand(value:unknown):CrmCommand|null {
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 const kinds=["claim","assign","follow_up","decline","withdraw"] as const;
 if(!validId(v.leadId)||!(kinds as readonly unknown[]).includes(v.kind))return null;
 const kind=v.kind as CrmCommand["kind"];
 const keys=kind==="assign"?["leadId","kind","coordinatorId"]:kind==="follow_up"?["leadId","kind","nextContactAt"]:["leadId","kind"];
 if(Object.keys(v).some(k=>!keys.includes(k)))return null;
 if(kind==="assign"&&!validId(v.coordinatorId))return null;
 if(kind==="follow_up"&&(typeof v.nextContactAt!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(v.nextContactAt)||!Number.isFinite(Date.parse(v.nextContactAt))))return null;
 return v as CrmCommand;
}
export async function confirmCrmActor(client:Client,actor:CrmActor,lock=false){
 const result=await client.query("SELECT id FROM public.users WHERE id=$1 AND role::text=$2"+(lock?" FOR SHARE":""),[actor.id,actor.role]);
 if(result.rowCount!==1)throw new CrmRejected(403);
}
export async function runCrmCommand(client:Client,actor:CrmActor,cmd:CrmCommand){
 await client.query("BEGIN");
 try{
  await confirmCrmActor(client,actor,true);
  const locked=await client.query("SELECT status::text FROM public.leads WHERE id=$1 FOR UPDATE",[cmd.leadId]);
  if(locked.rowCount!==1)throw new CrmRejected(404);
  const assignment=await client.query("SELECT coordinator_id FROM public.crm_lead_assignments WHERE lead_id=$1",[cmd.leadId]);
  const assigned:number|null=assignment.rows[0]?.coordinator_id??null;
  if(actor.role==="coordinator"&&assigned!==null&&assigned!==actor.id)throw new CrmRejected(404);
  if(["closed","declined","spam"].includes(locked.rows[0].status))throw new CrmRejected(409);
  let target=assigned;let next:string|null=null;
  if(cmd.kind==="claim"){
   if(actor.role!=="coordinator")throw new CrmRejected(403);
   if(assigned===actor.id){await client.query("COMMIT");return;}
   target=actor.id;
  }else if(cmd.kind==="assign"){
   if(actor.role!=="admin")throw new CrmRejected(403);
   const found=await client.query("SELECT id FROM public.users WHERE id=$1 AND role::text='coordinator' FOR SHARE",[cmd.coordinatorId]);
   if(found.rowCount!==1)throw new CrmRejected(400);
   target=cmd.coordinatorId!;
   if(assigned===target){await client.query("COMMIT");return;}
  }else{
   if(actor.role==="coordinator"&&assigned!==actor.id)throw new CrmRejected(404);
   if(cmd.kind==="follow_up"){
    next=cmd.nextContactAt!;
    if(Date.parse(next)<=Date.now())throw new CrmRejected(400);
    await client.query("UPDATE public.leads SET next_contact_at=$2,updated_at=now() WHERE id=$1",[cmd.leadId,next]);
   }else{
    // Rejection/withdrawal is declined, never closed; no review-email route or side effect.
    await client.query("UPDATE public.leads SET status='declined',closed_reason=$2::enum_leads_closed_reason,next_contact_at=NULL,updated_at=now() WHERE id=$1",[cmd.leadId,cmd.kind==="withdraw"?"plans_changed":"other"]);
   }
  }
  if(cmd.kind==="claim"||cmd.kind==="assign"){
   await client.query("INSERT INTO public.crm_lead_assignments(lead_id,coordinator_id) VALUES($1,$2) ON CONFLICT(lead_id) DO UPDATE SET coordinator_id=EXCLUDED.coordinator_id,assigned_at=now()",[cmd.leadId,target]);
   await client.query("UPDATE public.leads SET status='in_progress',updated_at=now() WHERE id=$1 AND status='new'",[cmd.leadId]);
  }
  await client.query("INSERT INTO public.crm_lead_activity(lead_id,actor_id,kind,coordinator_id,next_contact_at) VALUES($1,$2,$3,$4,$5)",[cmd.leadId,actor.id,cmd.kind,target,next]);
  await client.query("COMMIT");
 }catch(err){await client.query("ROLLBACK");throw err;}
}

