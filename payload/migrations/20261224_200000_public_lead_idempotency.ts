import {sql,type MigrateUpArgs,type MigrateDownArgs} from "@payloadcms/db-postgres";
export async function up({db}:MigrateUpArgs):Promise<void>{
 await db.execute(sql`
 ALTER TABLE public.leads ADD COLUMN public_submission_key varchar, ADD COLUMN public_submission_fingerprint varchar,
 ADD CONSTRAINT leads_public_submission_pair CHECK ((public_submission_key IS NULL AND public_submission_fingerprint IS NULL) OR
 (public_submission_key ~ '^[a-f0-9]{64}$' AND public_submission_fingerprint ~ '^[a-f0-9]{64}$' AND public_submission_key IS NOT NULL AND public_submission_fingerprint IS NOT NULL));
 CREATE TABLE public.public_lead_intake(
  submission_key text PRIMARY KEY CHECK(submission_key ~ '^[a-f0-9]{64}$'),
  fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
  lead_id integer UNIQUE REFERENCES public.leads(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE FUNCTION public.public_lead_intake_on_insert() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
 BEGIN
   IF NEW.public_submission_key IS NOT NULL THEN
     INSERT INTO public.public_lead_intake(submission_key,fingerprint,lead_id)
     VALUES(NEW.public_submission_key,NEW.public_submission_fingerprint,NEW.id);
   END IF;
   RETURN NEW;
 END; $$;
 CREATE TRIGGER public_lead_intake_on_insert AFTER INSERT ON public.leads
 FOR EACH ROW EXECUTE FUNCTION public.public_lead_intake_on_insert();
 CREATE FUNCTION public.public_lead_intake_immutable_fields() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
 BEGIN
   IF OLD.public_submission_key IS DISTINCT FROM NEW.public_submission_key OR OLD.public_submission_fingerprint IS DISTINCT FROM NEW.public_submission_fingerprint
   THEN RAISE EXCEPTION 'Public intake metadata is immutable'; END IF;
   RETURN NEW;
 END; $$;
 CREATE TRIGGER public_lead_intake_immutable_fields BEFORE UPDATE OF public_submission_key,public_submission_fingerprint ON public.leads
 FOR EACH ROW EXECUTE FUNCTION public.public_lead_intake_immutable_fields();
 `);
}
export async function down({db}:MigrateDownArgs):Promise<void>{
 await db.execute(sql`
 DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.public_lead_intake) THEN RAISE EXCEPTION 'Intake tokens exist; retain ledger'; END IF; END $$;
 DROP TRIGGER public_lead_intake_immutable_fields ON public.leads;DROP FUNCTION public.public_lead_intake_immutable_fields();
 DROP TRIGGER public_lead_intake_on_insert ON public.leads;DROP FUNCTION public.public_lead_intake_on_insert();
 DROP TABLE public.public_lead_intake;
 ALTER TABLE public.leads DROP CONSTRAINT leads_public_submission_pair,DROP COLUMN public_submission_key,DROP COLUMN public_submission_fingerprint;
 `);
}

