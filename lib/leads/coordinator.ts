import type { Client } from "pg";
import {isLeadCrmStatus,isTerminalLeadStatus} from "./crm";
import {crmRevision,commandFingerprint,equalDigest,receiptKeyHash,type RevisionTuple} from "./command-revision";
import type {CrmCommand} from "./command-contract";
export {parseCrmCommand} from "./command-contract";
export type {CrmCommand} from "./command-contract";
export type CrmActor = {id:number;role:"admin"|"coordinator"};
export class CrmRejected extends Error { constructor(public status:number){super("CRM command rejected");} }
export async function confirmCrmActor(client:Client,actor:CrmActor,lock=false){
 const result=await client.query("SELECT id FROM public.users WHERE id=$1 AND role::text=$2"+(lock?" FOR SHARE":""),[actor.id,actor.role]);
 if(result.rowCount!==1)throw new CrmRejected(403);
}
type NativeLead={id:number;status:string;next_contact_at:Date|null;last_contact_at:Date|null;created_at:Date;lead_version:string};
type Scope={lead:NativeLead;assigned:number|null;tuple:RevisionTuple};
async function readLockedScope(client:Client,leadId:number,lock:boolean):Promise<Scope>{
 const locked=await client.query("SELECT id,status::text,next_contact_at,last_contact_at,created_at,xmin::text AS lead_version FROM public.leads WHERE id=$1"+(lock?" FOR UPDATE":""),[leadId]);
 if(locked.rowCount!==1)throw new CrmRejected(404);
 const lead=locked.rows[0] as NativeLead;
 const assignment=await client.query("SELECT coordinator_id,xmin::text AS assignment_version FROM public.crm_lead_assignments WHERE lead_id=$1"+(lock?" FOR UPDATE":""),[leadId]);
 const activity=await client.query("SELECT max(id)::text AS activity_version FROM public.crm_lead_activity WHERE lead_id=$1",[leadId]);
 return {lead,assigned:assignment.rows[0]?.coordinator_id??null,tuple:{id:lead.id,lead_version:lead.lead_version,assignment_version:assignment.rows[0]?.assignment_version??null,activity_version:activity.rows[0].activity_version}};
}
function requireScope(actor:CrmActor,cmd:CrmCommand,scope:Scope){
 if(cmd.kind==="claim"&&actor.role!=="coordinator"||cmd.kind==="assign"&&actor.role!=="admin")throw new CrmRejected(403);
 if(actor.role==="coordinator"&&scope.assigned!==null&&scope.assigned!==actor.id)throw new CrmRejected(404);
 if(actor.role==="coordinator"&&cmd.kind!=="claim"&&scope.assigned!==actor.id)throw new CrmRejected(404);
}
const sameDate=(a:Date|null,b:string|null)=>a===null&&b===null||a!==null&&b!==null&&a.getTime()===Date.parse(b);
export async function runCrmCommand(client:Client,actor:CrmActor,cmd:CrmCommand){
 await client.query("BEGIN");
 try{
  await confirmCrmActor(client,actor,true);
  const key=receiptKeyHash(cmd.commandKey),fingerprint=commandFingerprint(cmd);
  // Consistent actor/key -> lead lock order. No PII in lock key; DB unique constraint is final guarantee.
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[`${actor.id}:${key}`]);
  const scope=await readLockedScope(client,cmd.leadId,true);requireScope(actor,cmd,scope);
  // Scope is checked before a key receipt can be read or returned, including after reassignment.
  const old=await client.query("SELECT lead_id,command_fingerprint,effect FROM public.crm_lead_activity WHERE actor_id=$1 AND command_key_hash=$2",[actor.id,key]);
  if(old.rowCount){
   if(old.rows[0].lead_id!==cmd.leadId||!equalDigest(old.rows[0].command_fingerprint,fingerprint))throw new CrmRejected(409);
   const revision=crmRevision(actor,scope.tuple);await client.query("COMMIT");return {outcome:"replayed" as const,effect:old.rows[0].effect as "applied"|"noop",revision};
  }
  if(!equalDigest(crmRevision(actor,scope.tuple),cmd.expectedRevision))throw new CrmRejected(409);
  if(!isLeadCrmStatus(scope.lead.status)||isTerminalLeadStatus(scope.lead.status))throw new CrmRejected(409);
  const previous=scope.lead;let effect:"applied"|"noop"="applied";
  if(cmd.kind==="claim"||cmd.kind==="assign"){
   const target=cmd.kind==="claim"?actor.id:cmd.coordinatorId!;
   if(cmd.kind==="assign"){
    const found=await client.query("SELECT id FROM public.users WHERE id=$1 AND role::text='coordinator' FOR SHARE",[target]);if(found.rowCount!==1)throw new CrmRejected(400);
   }
   if(scope.assigned===target)effect="noop";
   else{
    await client.query("INSERT INTO public.crm_lead_assignments(lead_id,coordinator_id) VALUES($1,$2) ON CONFLICT(lead_id) DO UPDATE SET coordinator_id=EXCLUDED.coordinator_id,assigned_at=now()",[cmd.leadId,target]);
    // Existing accepted claim/assign transition only; contact logging does not change status.
    await client.query("UPDATE public.leads SET status='in_progress',updated_at=now() WHERE id=$1 AND status='new'",[cmd.leadId]);
   }
  }else if(cmd.kind==="follow_up"){
   const next=cmd.nextContactAt!;if(Date.parse(next)<=Date.now())throw new CrmRejected(400);
   if(sameDate(previous.next_contact_at,next))effect="noop";
   else await client.query("UPDATE public.leads SET next_contact_at=$2,updated_at=now() WHERE id=$1",[cmd.leadId,next]);
  }else if(cmd.kind==="decline"||cmd.kind==="withdraw"){
   await client.query("UPDATE public.leads SET status='declined',closed_reason=$2::enum_leads_closed_reason,next_contact_at=NULL,updated_at=now() WHERE id=$1",[cmd.leadId,cmd.kind==="withdraw"?"plans_changed":"other"]);
  }else{
   const occurred=Date.parse(cmd.occurredAt!);
   // Operator attests a real past event. No call/email/booking is initiated or inferred.
   if(occurred> Date.now()||occurred<previous.created_at.getTime())throw new CrmRejected(400);
   if(cmd.kind==="contact_received"&&(!previous.last_contact_at||occurred>previous.last_contact_at.getTime())){
    await client.query("UPDATE public.leads SET last_contact_at=$2,updated_at=now() WHERE id=$1",[cmd.leadId,cmd.occurredAt]);
   }
   // Contact attempt or older actual response is an applied historical event only.
  }
  const current=await readLockedScope(client,cmd.leadId,false);
  await client.query(`INSERT INTO public.crm_lead_activity(lead_id,actor_id,kind,coordinator_id,next_contact_at,command_key_hash,command_fingerprint,effect,previous_status,current_status,previous_coordinator_id,previous_next_contact_at,previous_last_contact_at,current_last_contact_at,occurred_at,contact_channel,contact_outcome)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,[
    cmd.leadId,actor.id,cmd.kind,current.assigned,current.lead.next_contact_at,key,fingerprint,effect,previous.status,current.lead.status,scope.assigned,previous.next_contact_at,previous.last_contact_at,current.lead.last_contact_at,cmd.occurredAt??null,cmd.channel??null,cmd.outcome??null,
  ]);
  const final=await readLockedScope(client,cmd.leadId,false),revision=crmRevision(actor,final.tuple);
  await client.query("COMMIT");return {outcome:effect,effect,revision};
 }catch(err){await client.query("ROLLBACK");throw err;}
}
