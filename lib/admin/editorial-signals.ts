/** Current, derived editorial signals. No delivery, acknowledgment, queue writes or new storage. */
import type {Client} from "pg";
import {irkutskDay} from "@/lib/events/calendar";
import {confirmFactActor,type FactActor} from "./fact-evidence";
import {FACT_CITY} from "./fact-evidence-contract";
import {EDITORIAL_SIGNAL_LIMIT,editorialSignalDto,type EditorialSignalRow,type EditorialSignals} from "./editorial-signal-contract";

export async function listEditorialSignals(c:Client,a:FactActor,now=new Date()):Promise<EditorialSignals>{
 await c.query("BEGIN");
 try{
  await confirmFactActor(c,a,false);
  // One snapshot makes precedence and scope consistent under concurrent verification/reassignment.
  // Active linked task represents a currently due fact only for the exact revision.
  // Resolved fact can still have an independent workflow review; obsolete/deleted causes do not signal.
  // Task scope is applied after global fact coverage: other editors cannot see/duplicate assigned causes.
  const result=await c.query<EditorialSignalRow>(`
   WITH facts AS (
    SELECT id,city_id,target_type,target_id,field_key,revision,state,next_review_date,target_deleted,
      (state<>'verified' OR coalesce(next_review_date<=$2::date,false)) AS due
    FROM public.fact_evidence WHERE city_id=$1
   ), active AS (
    SELECT t.id,t.revision,t.target_type,t.target_id,t.task_kind,t.state,t.assigned_to,t.due_at,t.priority,t.fact_evidence_id,t.fact_revision FROM public.editor_tasks t LEFT JOIN facts f ON f.id=t.fact_evidence_id
    WHERE t.city_id=$1 AND t.state IN ('todo','in_progress','needs_changes','ready_review')
      AND (t.fact_evidence_id IS NULL OR (f.id IS NOT NULL AND NOT f.target_deleted AND (NOT f.due OR f.revision=t.fact_revision)))
   ), candidates AS (
    SELECT 'task:'||t.id::text AS key,t.revision,'task'::text AS source,t.id::text AS source_id,
      CASE WHEN t.due_at<$3::timestamptz THEN 'overdue' WHEN t.state='ready_review' THEN 'ready_review'
        WHEN t.assigned_to IS NULL THEN 'unassigned' ELSE 'assigned' END AS reason,
      t.target_type,t.target_id,t.task_kind AS kind,NULL::text AS field_key,t.state,t.due_at,NULL::text AS due_date,
      CASE WHEN t.due_at<$3::timestamptz THEN 0 WHEN t.state='ready_review' THEN 1 WHEN t.priority='urgent' THEN 2 ELSE 4 END AS rank
    FROM active t WHERE ($4::text<>'editor' OR t.assigned_to=$5::integer)
    UNION ALL
    SELECT 'fact-evidence:'||f.id::text||':'||f.revision::text,f.revision,'fact',f.id::text,'due_fact',
      f.target_type,f.target_id,NULL::text,f.field_key,
      CASE WHEN f.state='verified' THEN 'outdated' ELSE f.state END,NULL::timestamptz,f.next_review_date::text,3
    FROM facts f WHERE f.due AND NOT f.target_deleted
      AND NOT EXISTS (SELECT 1 FROM active t WHERE t.fact_evidence_id=f.id AND t.fact_revision=f.revision)
   )
   SELECT key,revision,source,source_id,reason,target_type,target_id,kind,field_key,state,due_at,due_date,
     count(*) OVER()::int AS total
   FROM candidates ORDER BY rank,due_at NULLS LAST,due_date NULLS LAST,key LIMIT $6
  `,[FACT_CITY,irkutskDay(now),now.toISOString(),a.role,a.id,EDITORIAL_SIGNAL_LIMIT]);
  const records=result.rows.map(editorialSignalDto);
  const total=result.rows[0]?.total??0;
  await c.query("COMMIT");
  return {total,records,generatedAt:now.toISOString()};
 }catch(e){await c.query("ROLLBACK");throw e;}
}