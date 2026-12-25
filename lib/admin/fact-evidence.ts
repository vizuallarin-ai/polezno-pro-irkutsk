import type {Client} from "pg";
import {irkutskDay} from "@/lib/events/calendar";
import {FACT_CITY,FACT_TARGETS,factField,type FactRef,type FactState,type FactTargetType} from "./fact-evidence-contract";
import {dueFactKey,effectiveFactState,reviewPolicy,type ReviewCommand} from "./fact-review-policy";
export type FactActor={id:number;role:"admin"|"editor"|"developer"};
export class FactRejected extends Error{constructor(public status:number){super("Fact evidence request rejected");}}
const quote=(s:string)=>{if(!/^[a-z][a-z0-9_]*$/u.test(s))throw Error("Invalid configured evidence identifier");return '"'+s+'"';};
const tableFor=(target:FactTargetType)=>"public."+quote(target);
const dateText="checked_date::text AS checked_date,next_review_date::text AS next_review_date";
const evidenceSelect="id::text,city_id,target_type,target_id,field_key,claim_hash,target_deleted,state,source_kind,source_url,source_note,"+dateText+",checked_by,comment,revision,updated_by,updated_at";
type EvidenceRow={id:string;city_id:string;target_type:FactTargetType;target_id:number;field_key:string;claim_hash:string|null;target_deleted:boolean;state:FactState;source_kind:string|null;source_url:string|null;source_note:string|null;checked_date:string|null;next_review_date:string|null;checked_by:number|null;comment:string|null;revision:number;updated_by:number|null;updated_at:Date};
export function evidenceDto(e:EvidenceRow,today:string,claimHash?:string|null){
 const stale=claimHash!==undefined&&e.claim_hash!==claimHash;
 const state=stale?"unverified":effectiveFactState(e.state,e.next_review_date,today);
 return {id:e.id,cityId:e.city_id,target:e.target_type,targetId:e.target_id,fieldKey:e.field_key,revision:e.revision,state,storedState:e.state,staleEvidence:stale,targetDeleted:e.target_deleted,sourceKind:e.source_kind,sourceUrl:e.source_url,sourceNote:e.source_note,checkedDate:e.checked_date,nextReviewDate:e.next_review_date,checkedBy:e.checked_by,comment:e.comment,updatedBy:e.updated_by,updatedAt:e.updated_at,dueKey:state==="verified"?null:dueFactKey(e.id,e.revision)};
}
export async function confirmFactActor(client:Client,actor:FactActor,write=false){
 if(write&&actor.role==="developer")throw new FactRejected(403);
 if(!(["admin","editor","developer"] as const).includes(actor.role)||!Number.isSafeInteger(actor.id)||actor.id<=0)throw new FactRejected(403);
 const result=await client.query("SELECT id FROM public.users WHERE id=$1 AND role::text=$2 FOR SHARE",[actor.id,actor.role]);
 if(result.rowCount!==1)throw new FactRejected(403);
}
async function withTransaction<T>(c:Client,a:FactActor,write:boolean,fn:()=>Promise<T>):Promise<T>{
 await c.query("BEGIN");
 try{await confirmFactActor(c,a,write);const result=await fn();await c.query("COMMIT");return result;}catch(e){await c.query("ROLLBACK");throw e;}
}
async function currentClaim(c:Client,ref:FactRef,lock:boolean) {
 if(!factField(ref.target,ref.fieldKey))throw new FactRejected(400);
 const rows=await c.query("SELECT public.fact_evidence_claim(to_jsonb(t),$2,$3) AS claim,public.fact_evidence_claim_hash(public.fact_evidence_claim(to_jsonb(t),$2,$3)) AS hash,"+quote(FACT_TARGETS[ref.target].labelColumn)+"::text AS title FROM "+tableFor(ref.target)+" AS t WHERE id=$1"+(lock?" FOR UPDATE":" FOR SHARE"),[ref.targetId,ref.target,ref.fieldKey]);
 return rows.rows[0] as {claim:unknown;hash:string;title:string}|undefined;
}
async function currentEvidence(c:Client,ref:FactRef,lock:boolean){
 const result=await c.query<EvidenceRow>("SELECT "+evidenceSelect+" FROM public.fact_evidence WHERE city_id=$1 AND target_type=$2 AND target_id=$3 AND field_key=$4"+(lock?" FOR UPDATE":""),[FACT_CITY,ref.target,ref.targetId,ref.fieldKey]);
 return result.rows[0]||null;
}
export async function readFactEvidence(c:Client,a:FactActor,ref:FactRef,now=new Date()){
 return withTransaction(c,a,false,async()=>{
  const claim=await currentClaim(c,ref,false), evidence=await currentEvidence(c,ref,false);
  if(!claim&&!evidence)throw new FactRejected(404);
  const today=irkutskDay(now);
  const history=evidence?(await c.query("SELECT id::text,revision,actor_id,action,created_at,previous_value->>'state' AS previous_state,current_value->>'state' AS state,current_value->>'checked_date' AS checked_date,current_value->>'next_review_date' AS next_review_date,current_value->>'source_kind' AS source_kind,current_value->>'source_url' AS source_url,current_value->>'source_note' AS source_note,current_value->>'comment' AS comment FROM public.fact_evidence_audit WHERE evidence_id=$1 ORDER BY revision DESC LIMIT 50",[evidence.id])).rows:[];
  return {role:a.role,cityId:FACT_CITY,ref,title:claim?.title?.slice(0,200)||"Объект удалён",claim:claim?.claim??null,claimToken:claim?.hash??null,targetExists:Boolean(claim),today,revision:evidence?.revision??0,evidence:evidence?evidenceDto(evidence,today,claim?.hash??null):null,history};
 });
}
export async function saveFactEvidence(c:Client,a:FactActor,cmd:ReviewCommand,now=new Date()){
 return withTransaction(c,a,true,async()=>{
  // The target row lock serializes review with all native Payload / SQL content edits.
  const claim=await currentClaim(c,cmd,true);if(!claim)throw new FactRejected(404);
  if(claim.hash!==cmd.claimToken)throw new FactRejected(409);
  const old=await currentEvidence(c,cmd,true);
  if((old?.revision??0)!==cmd.baseRevision)throw new FactRejected(409);
  const review=reviewPolicy(cmd,claim.claim,now);if(!review)throw new FactRejected(400);
  const params=[FACT_CITY,cmd.target,cmd.targetId,cmd.fieldKey,claim.hash,cmd.state,cmd.sourceKind,cmd.sourceUrl,cmd.sourceNote,cmd.checkedDate,review.nextReviewDate,cmd.checkedDate?a.id:null,cmd.comment,a.id];
  // DB stores only the claim hash: actual fact value remains in its source collection.
  const result=await c.query("INSERT INTO public.fact_evidence(city_id,target_type,target_id,field_key,claim_hash,state,source_kind,source_url,source_note,checked_date,next_review_date,checked_by,comment,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT(city_id,target_type,target_id,field_key) DO UPDATE SET claim_hash=EXCLUDED.claim_hash,target_deleted=false,state=EXCLUDED.state,source_kind=EXCLUDED.source_kind,source_url=EXCLUDED.source_url,source_note=EXCLUDED.source_note,checked_date=EXCLUDED.checked_date,next_review_date=EXCLUDED.next_review_date,checked_by=EXCLUDED.checked_by,comment=EXCLUDED.comment,updated_by=EXCLUDED.updated_by,updated_at=now(),revision=fact_evidence.revision+1 RETURNING id::text,revision",[...params]);
  const fresh=result.rows[0] as {id:string;revision:number};
  // Every evidence edit is versioned. System invalidation uses a separate trigger/audit action.
  await c.query("INSERT INTO public.fact_evidence_audit(evidence_id,revision,actor_id,action,previous_value,current_value) SELECT id,revision,$2,'reviewed',$3::jsonb,to_jsonb(fact_evidence) FROM public.fact_evidence WHERE id=$1",[fresh.id,a.id,old?JSON.stringify(old):null]);
  return {ok:true,id:fresh.id,revision:fresh.revision,state:effectiveFactState(cmd.state,review.nextReviewDate,irkutskDay(now))};
 });
}
export async function listFactTargets(c:Client,a:FactActor,target:FactTargetType,q:string,page:number){
 return withTransaction(c,a,false,async()=>{
  const label=quote(FACT_TARGETS[target].labelColumn),table=tableFor(target);
  const where=q?" WHERE "+label+" ILIKE $1":"";
  const values=q?["%"+q+"%"]:[];
  const count=await c.query("SELECT count(*)::int AS total FROM "+table+where,values);
  const records=await c.query("SELECT id,left(coalesce("+label+",''),200) AS title FROM "+table+where+" ORDER BY "+label+",id LIMIT 20 OFFSET $"+(values.length+1),[...values,(page-1)*20]);
  return {cityId:FACT_CITY,role:a.role,total:count.rows[0].total,page,records:records.rows};
 });
}
export async function listFactDue(c:Client,a:FactActor,page:number,now=new Date()){
 return withTransaction(c,a,false,async()=>{
  const today=irkutskDay(now);
  const where=" WHERE city_id=$1 AND (state<>'verified' OR next_review_date<=$2::date)";
  const total=await c.query("SELECT count(*)::int AS total FROM public.fact_evidence"+where,[FACT_CITY,today]);
  const rows=await c.query("SELECT id::text,target_type,target_id,field_key,state,next_review_date::text AS next_review_date,target_deleted,revision FROM public.fact_evidence"+where+" ORDER BY next_review_date NULLS FIRST,updated_at DESC,id LIMIT 30 OFFSET $3",[FACT_CITY,today,(page-1)*30]);
  return {cityId:FACT_CITY,role:a.role,total:total.rows[0].total,page,records:rows.rows.map(e=>({id:e.id,target:e.target_type,targetId:e.target_id,fieldKey:e.field_key,state:effectiveFactState(e.state,e.next_review_date,today),dueAt:e.next_review_date,targetDeleted:e.target_deleted,revision:e.revision,dedupKey:dueFactKey(e.id,e.revision)}))};
 });
}

/** DEV17 private, bounded per-field status projection for native Partner rows
 * already resolved through the caller's Payload ACL. No claim data, source URL,
 * notes, actor identifiers, history, or hash strings are returned. */
export async function readPartnerFactReadiness(c:Client,a:FactActor,ids:readonly number[],now=new Date()){
 if(ids.length>30||ids.some(id=>!Number.isSafeInteger(id)||id<=0||id>2147483647))throw new FactRejected(400);
 const unique=[...new Set(ids)];if(!unique.length)return [];
 const keys=Object.keys(FACT_TARGETS.partners.fields),today=irkutskDay(now);
 return withTransaction(c,a,false,async()=>{
  const result=await c.query<{target_id:number;field_key:string;state:FactState|null;checked_date:string|null;next_review_date:string|null;claim_current:boolean|null;target_deleted:boolean|null}>(
   "SELECT p.id AS target_id,k.field_key,e.state,e.checked_date::text AS checked_date,e.next_review_date::text AS next_review_date,e.claim_hash=public.fact_evidence_claim_hash(public.fact_evidence_claim(to_jsonb(p),'partners',k.field_key)) AS claim_current,e.target_deleted FROM public.partners p CROSS JOIN unnest($2::text[]) AS k(field_key) LEFT JOIN public.fact_evidence e ON e.city_id=$3 AND e.target_type='partners' AND e.target_id=p.id AND e.field_key=k.field_key WHERE p.id=ANY($1::int[]) ORDER BY p.id,k.field_key",[unique,keys,FACT_CITY]);
  return result.rows.map(e=>({targetId:e.target_id,fieldKey:e.field_key,state:e.state===null?"not-recorded" as const:e.claim_current!==true||e.target_deleted?"unverified" as const:effectiveFactState(e.state,e.next_review_date,today),checkedDate:e.checked_date,nextReviewDate:e.next_review_date,claimCurrent:e.state===null?null:e.claim_current===true&&!e.target_deleted}));
 });
}

