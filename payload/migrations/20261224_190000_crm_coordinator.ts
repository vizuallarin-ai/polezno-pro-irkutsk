import { sql, type MigrateUpArgs, type MigrateDownArgs } from "@payloadcms/db-postgres";
export async function up({db}: MigrateUpArgs): Promise<void> {
 await db.execute(sql`
 ALTER TYPE public.enum_users_role ADD VALUE IF NOT EXISTS 'coordinator';
 CREATE TABLE public.crm_lead_assignments (
   lead_id integer PRIMARY KEY REFERENCES public.leads(id) ON DELETE CASCADE,
   coordinator_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
   assigned_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE INDEX crm_lead_assignments_coordinator_idx ON public.crm_lead_assignments(coordinator_id);
 CREATE TABLE public.crm_lead_activity (
   id bigserial PRIMARY KEY, lead_id integer NOT NULL, actor_id integer NOT NULL,
   kind text NOT NULL CHECK(kind IN ('claim','assign','follow_up','decline','withdraw')),
   coordinator_id integer, next_contact_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE INDEX crm_lead_activity_lead_idx ON public.crm_lead_activity(lead_id,id DESC);
 CREATE FUNCTION public.crm_activity_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
 BEGIN RAISE EXCEPTION 'CRM activity is append-only'; END; $$;
 CREATE TRIGGER crm_activity_no_update_delete BEFORE UPDATE OR DELETE ON public.crm_lead_activity
 FOR EACH ROW EXECUTE FUNCTION public.crm_activity_immutable();
 `);
}
export async function down({db}: MigrateDownArgs): Promise<void> {
 // Keep additive enum label backward compatible. Never discard live CRM history.
 await db.execute(sql`
 DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.crm_lead_activity) OR EXISTS(SELECT 1 FROM public.crm_lead_assignments)
 OR EXISTS(SELECT 1 FROM public.users WHERE role::text='coordinator')
 THEN RAISE EXCEPTION 'CRM coordinator data exists; explicit retention decision required'; END IF;
 END $$;
 DROP TABLE public.crm_lead_activity; DROP FUNCTION public.crm_activity_immutable();
 DROP TABLE public.crm_lead_assignments;
 `);
}

