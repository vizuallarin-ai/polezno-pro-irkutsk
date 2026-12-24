import { sql, type MigrateUpArgs, type MigrateDownArgs } from "@payloadcms/db-postgres";

// The event is inserted in the same PostgreSQL transaction as the lead.
// One event per lead and eligible owner. No lead fields or PII are copied.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE public.owner_lead_inbox (
      lead_id integer NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
      owner_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now(),
      read_at timestamptz,
      PRIMARY KEY (lead_id, owner_id)
    );
    CREATE INDEX owner_lead_inbox_owner_created_idx ON public.owner_lead_inbox (owner_id, created_at DESC);
    CREATE FUNCTION public.owner_inbox_on_lead() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    BEGIN
      INSERT INTO public.owner_lead_inbox (lead_id, owner_id)
      SELECT NEW.id, users.id FROM public.users AS users WHERE users.role = 'admin'
      ON CONFLICT (lead_id, owner_id) DO NOTHING;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER owner_inbox_on_lead_insert AFTER INSERT ON public.leads
      FOR EACH ROW EXECUTE FUNCTION public.owner_inbox_on_lead();
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TRIGGER owner_inbox_on_lead_insert ON public.leads;
    DROP FUNCTION public.owner_inbox_on_lead();
    DROP TABLE public.owner_lead_inbox;
  `);
}
