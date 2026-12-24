import type { Client } from "pg";
import type { CrmActor } from "./coordinator";
import {crmRevision,type RevisionTuple} from "./command-revision";
import {DEFAULT_CONSENT_TEXT,DEFAULT_CONSENT_VERSION} from "../leads-constants";
import { ACTIVE_LEAD_STATUSES, OWNER_TIMEZONE, UNSCHEDULED_SIGNAL_STATUSES } from "./crm";
import { CRM_HISTORY_SIZE, CRM_PAGE_SIZE, CRM_REQUEST_TYPES, CRM_SOURCES, type CrmQueueFilters } from "./queue-contract";

/** Read-only projection of the existing assignment and lead tables. All counts and the page share one SQL snapshot. */
export async function readCrmQueue(c:Client,actor:CrmActor,filters:CrmQueueFilters,now=new Date()){
 const {rows}=await c.query(`WITH scoped AS (
  SELECT l.id,l.status::text AS status,l.request_type::text AS request_type,l.source::text AS source,l.next_contact_at,l.created_at,a.coordinator_id,l.xmin::text AS lead_version,a.xmin::text AS assignment_version,
    CASE WHEN $1='admin' OR a.coordinator_id=$2 THEN l.name ELSE NULL END AS name,
    CASE WHEN l.status::text=ANY($3::text[]) AND l.next_contact_at<$5::timestamptz THEN 'overdue'
         WHEN l.status::text=ANY($3::text[]) AND l.next_contact_at>=$5::timestamptz AND (l.next_contact_at AT TIME ZONE $6::text)::date=($5::timestamptz AT TIME ZONE $6::text)::date THEN 'today'
         WHEN l.status::text=ANY($4::text[]) AND l.next_contact_at IS NULL THEN 'unscheduled'
         ELSE 'none' END AS follow_up
  FROM public.leads l LEFT JOIN public.crm_lead_assignments a ON a.lead_id=l.id
  WHERE ($1='admin' OR a.coordinator_id=$2 OR (a.coordinator_id IS NULL AND l.status::text=ANY($3::text[])))
 ), base AS (
  SELECT * FROM scoped WHERE ($7='all' OR ($7='unknown' AND (request_type IS NULL OR NOT(request_type=ANY($14::text[])))) OR request_type=$7)
   AND ($8='all' OR ($8='unknown' AND (source IS NULL OR NOT(source=ANY($15::text[])))) OR source=$8)
   AND ($9='all' OR ($9='unassigned' AND coordinator_id IS NULL) OR ($9='mine' AND coordinator_id=$2) OR coordinator_id::text=$9)
   AND ($10::int=0 OR (created_at>=((($5::timestamptz AT TIME ZONE $6::text)::date-($10::int-1))::timestamp AT TIME ZONE $6::text) AND created_at<=$5::timestamptz))
 ), counted AS (
  SELECT jsonb_build_object('all',count(*),'overdue',count(*) FILTER(WHERE follow_up='overdue'),'new',count(*) FILTER(WHERE status='new'),
  'today',count(*) FILTER(WHERE follow_up='today'),'unscheduled',count(*) FILTER(WHERE follow_up='unscheduled'),
  'in_progress',count(*) FILTER(WHERE status='in_progress'),'replied',count(*) FILTER(WHERE status='replied'),'booked',count(*) FILTER(WHERE status='booked'),
  'closed',count(*) FILTER(WHERE status='closed'),'declined',count(*) FILTER(WHERE status='declined'),'spam',count(*) FILTER(WHERE status='spam')) AS totals FROM base
 ), chosen AS (
  SELECT *,CASE WHEN follow_up='overdue' THEN 0 WHEN status='new' THEN 1 WHEN status=ANY($3::text[]) AND next_contact_at IS NOT NULL THEN 2 WHEN status=ANY($3::text[]) THEN 3 ELSE 4 END AS order_rank
  FROM base WHERE $11='all' OR status=$11 OR follow_up=$11
 ), paging AS (
  SELECT count(*)::int AS total,LEAST($12::int,GREATEST(1,CEIL(count(*)::numeric/$13::int)::int)) AS page FROM chosen
 ), page_rows AS (
  SELECT id,status,request_type,next_contact_at,created_at,coordinator_id,name,follow_up,order_rank,lead_version,assignment_version,(SELECT max(h.id)::text FROM public.crm_lead_activity h WHERE h.lead_id=chosen.id) AS activity_version
  FROM chosen ORDER BY order_rank,CASE WHEN order_rank IN (0,2) THEN next_contact_at END ASC NULLS LAST,created_at DESC,id DESC
  LIMIT $13::int OFFSET (SELECT (page-1)*$13::int FROM paging)
 ) SELECT totals, paging.total, paging.page,
 COALESCE((SELECT jsonb_agg(to_jsonb(page_rows)-'order_rank' ORDER BY order_rank,CASE WHEN order_rank IN (0,2) THEN next_contact_at END ASC NULLS LAST,created_at DESC,id DESC) FROM page_rows),'[]'::jsonb) AS leads FROM counted CROSS JOIN paging`,[
  actor.role,actor.id,ACTIVE_LEAD_STATUSES,UNSCHEDULED_SIGNAL_STATUSES,now.toISOString(),OWNER_TIMEZONE,
  filters.requestType,filters.source,filters.assignee,filters.period==="all"?0:Number(filters.period),filters.bucket,filters.page,CRM_PAGE_SIZE,
  CRM_REQUEST_TYPES.map(x=>x.value),CRM_SOURCES.map(x=>x.value),
 ]);
 const page=rows[0];
 const staff=actor.role==="admin"?(await c.query("SELECT id, name, count(*) OVER()::int AS total FROM public.users WHERE role::text='coordinator' ORDER BY id LIMIT 50")).rows:[];
 const coordinators=staff.map(({id,name})=>({id,name}));
 const leads=(page.leads as (RevisionTuple&Record<string,unknown>)[]).map(row=>withRevision(actor,row));
 return {role:actor.role,actorId:actor.id,scope:"irkutsk-single-city",filters:{...filters,page:page.page},totals:page.totals,total:page.total,page:page.page,pageSize:CRM_PAGE_SIZE,leads,coordinators,coordinatorTotal:staff[0]?.total??0};
}

function withRevision(actor:CrmActor,row:RevisionTuple&Record<string,unknown>){
 const {lead_version,assignment_version,activity_version,...safe}=row;
 return {...safe,revision:crmRevision(actor,{id:row.id,lead_version,assignment_version,activity_version})};
}

/** Scoped detail and history use the same SQL snapshot: no history leak after assignment changes. */
export async function readCrmDetail(c:Client,actor:CrmActor,id:number,requestedPage:number){
 const {rows}=await c.query(`WITH lead AS (
 SELECT l.id,l.name,l.contact,l.email,l.phone,l.message,l.status,l.request_type,l.next_contact_at,l.last_contact_at,l.created_at,a.coordinator_id,
 l.xmin::text AS lead_version,a.xmin::text AS assignment_version,(SELECT max(h.id)::text FROM public.crm_lead_activity h WHERE h.lead_id=l.id) AS activity_version,
 l.consent_accepted IS TRUE AS consent_recorded,COALESCE(l.consent_text=$6 AND l.consent_version=$7 AND l.consent_accepted_at IS NOT NULL,false) AS consent_matches_form,
 CASE WHEN l.consent_accepted IS TRUE THEN l.consent_accepted_at ELSE NULL END AS consent_recorded_at
 FROM public.leads l LEFT JOIN public.crm_lead_assignments a ON a.lead_id=l.id WHERE l.id=$1 AND ($2='admin' OR a.coordinator_id=$3)
 ), scoped_history AS (
 SELECT h.id::text AS id,h.actor_id,h.kind,h.coordinator_id,h.next_contact_at,h.created_at,h.id AS order_id,
 h.previous_status,h.current_status,h.previous_coordinator_id,h.previous_next_contact_at,h.previous_last_contact_at,h.current_last_contact_at,
 h.occurred_at,h.contact_channel,h.contact_outcome,h.command_key_hash IS NULL AS legacy
 FROM public.crm_lead_activity h JOIN lead ON lead.id=h.lead_id WHERE h.effect IS DISTINCT FROM 'noop'
 ), paging AS (
 SELECT count(*)::int AS total,LEAST($4::int,GREATEST(1,CEIL(count(*)::numeric/$5::int)::int)) AS page FROM scoped_history
 ), history_rows AS (
 SELECT * FROM scoped_history ORDER BY order_id DESC LIMIT $5::int OFFSET (SELECT (page-1)*$5::int FROM paging)
 ) SELECT to_jsonb(lead) AS lead,paging.total,paging.page,COALESCE((SELECT jsonb_agg(to_jsonb(history_rows)-'order_id' ORDER BY order_id DESC) FROM history_rows),'[]'::jsonb) AS history FROM lead CROSS JOIN paging`,[id,actor.role,actor.id,requestedPage,CRM_HISTORY_SIZE,DEFAULT_CONSENT_TEXT,DEFAULT_CONSENT_VERSION]);
 if(!rows.length)return null;
 const row=rows[0];
 const {consent_recorded,consent_matches_form,consent_recorded_at,...lead}=row.lead;
 // A matching native value is still only recorded input, not verified provenance or permission to contact for another purpose.
 const consent={request:consent_recorded?(consent_matches_form?"recorded_matches_form":"recorded_unverified"):"not_recorded",version:consent_recorded&&consent_matches_form?DEFAULT_CONSENT_VERSION:null,recordedAt:consent_recorded?consent_recorded_at:null,review:"not_established",marketing:"not_established",partner:"not_established"};
 return {lead:withRevision(actor,lead),history:row.history,historyTotal:row.total,historyPage:row.page,historyPageSize:CRM_HISTORY_SIZE,consent};
}