import {sql,type MigrateUpArgs,type MigrateDownArgs} from "@payloadcms/db-postgres";
import {TASK_TARGETS_V1} from "../../lib/admin/editor-task-targets-v1";
const targets=Object.keys(TASK_TARGETS_V1).map(s=>"'"+s.replace(/'/gu,"''")+"'").join(",");
export async function up({db}:MigrateUpArgs):Promise<void>{
 await db.execute(sql.raw([
 "CREATE TABLE public.editor_tasks(",
 " id bigserial PRIMARY KEY,city_id text NOT NULL DEFAULT 'irkutsk',target_type text NOT NULL,target_id integer,task_kind text NOT NULL,",
 " reason text NOT NULL,reason_key text NOT NULL,fact_evidence_id bigint REFERENCES public.fact_evidence(id) ON DELETE RESTRICT,fact_revision integer,dedup_key text,",
 " assigned_to integer CHECK(assigned_to IS NULL OR assigned_to>0),priority text NOT NULL,due_at timestamptz,state text NOT NULL DEFAULT 'todo',",
 " review_native_token text,review_native_at timestamptz,review_version_id integer,submitted_by integer,",
 " revision integer NOT NULL DEFAULT 1 CHECK(revision>0),created_by integer NOT NULL CHECK(created_by>0),updated_by integer NOT NULL CHECK(updated_by>0),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),",
 " active_key text GENERATED ALWAYS AS (CASE WHEN state IN ('todo','in_progress','needs_changes','ready_review') THEN reason_key ELSE NULL END) STORED,",
 " CONSTRAINT editor_tasks_city CHECK(city_id='irkutsk'),",
 " CONSTRAINT editor_tasks_target CHECK(target_type IN ("+targets+") AND ((target_id IS NULL AND task_kind='create') OR (target_id IS NOT NULL AND target_id>0))),",
 " CONSTRAINT editor_tasks_kind CHECK(task_kind IN ('create','update','review','fact','photo','right','link','localization')),",
 " CONSTRAINT editor_tasks_state CHECK(state IN ('todo','in_progress','needs_changes','ready_review','done','cancelled')),",
 " CONSTRAINT editor_tasks_priority CHECK(priority IN ('low','normal','high','urgent')),",
 " CONSTRAINT editor_tasks_reason CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),",
 " CONSTRAINT editor_tasks_fact CHECK((fact_evidence_id IS NULL AND fact_revision IS NULL AND dedup_key IS NULL AND reason_key ~ '^manual:[a-f0-9]{64}$') OR (task_kind='fact' AND target_id IS NOT NULL AND fact_evidence_id IS NOT NULL AND fact_revision IS NOT NULL AND fact_revision>0 AND dedup_key IS NOT NULL AND dedup_key='fact-evidence:'||fact_evidence_id::text||':'||fact_revision::text AND reason_key='fact:'||fact_evidence_id::text)),",
 " CONSTRAINT editor_tasks_saved_review CHECK((review_native_token IS NULL AND review_native_at IS NULL AND review_version_id IS NULL AND submitted_by IS NULL) OR (review_native_token IS NOT NULL AND review_native_token ~ '^[a-f0-9]{64}$' AND review_native_at IS NOT NULL AND submitted_by IS NOT NULL)),",
 " CONSTRAINT editor_tasks_review_state CHECK(state NOT IN ('ready_review','done') OR (target_id IS NOT NULL AND review_native_token IS NOT NULL)),",
 " CONSTRAINT editor_tasks_active_unique UNIQUE(city_id,active_key),",
 " CONSTRAINT editor_tasks_dedup UNIQUE(city_id,dedup_key)",
 ");",
 "CREATE INDEX editor_tasks_queue_idx ON public.editor_tasks(city_id,state,assigned_to,due_at);",
 "CREATE TABLE public.editor_task_audit(",
 " id bigserial PRIMARY KEY,task_id bigint NOT NULL REFERENCES public.editor_tasks(id) ON DELETE RESTRICT,revision integer NOT NULL CHECK(revision>0),actor_id integer NOT NULL CHECK(actor_id>0),action text NOT NULL,note text,previous_value jsonb,current_value jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),",
 " CONSTRAINT editor_task_audit_revision UNIQUE(task_id,revision),",
 " CONSTRAINT editor_task_audit_action CHECK(action IN ('created','generated_fact','superseded','planned','attached','transitioned','noted')),",
 " CONSTRAINT editor_task_audit_note CHECK(note IS NULL OR length(btrim(note)) BETWEEN 1 AND 1000)",
 ");",
 "CREATE FUNCTION public.editor_task_audit_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$ BEGIN RAISE EXCEPTION 'Editor task audit is immutable'; END $$;",
 "CREATE TRIGGER editor_task_audit_no_update_delete BEFORE UPDATE OR DELETE ON public.editor_task_audit FOR EACH ROW EXECUTE FUNCTION public.editor_task_audit_immutable();",
 ].join("\n")));
}
export async function down({db}:MigrateDownArgs):Promise<void>{
 await db.execute(sql.raw([
 "DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.editor_tasks) OR EXISTS(SELECT 1 FROM public.editor_task_audit) THEN RAISE EXCEPTION 'Editor tasks exist; retain ledger'; END IF; END $$;",
 "DROP TRIGGER editor_task_audit_no_update_delete ON public.editor_task_audit;",
 "DROP FUNCTION public.editor_task_audit_immutable(); DROP TABLE public.editor_task_audit; DROP TABLE public.editor_tasks;",
 ].join("\n")));
}
