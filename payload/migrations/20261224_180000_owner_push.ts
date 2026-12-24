import { sql, type MigrateUpArgs, type MigrateDownArgs } from "@payloadcms/db-postgres";
export async function up({db}: MigrateUpArgs): Promise<void> {
 await db.execute(sql`
 CREATE TABLE public.owner_push_subscriptions (
   id serial PRIMARY KEY, owner_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
   endpoint text UNIQUE, p256dh text, auth text, created_at timestamptz NOT NULL DEFAULT now(),
   revoked_at timestamptz,
   CHECK ((revoked_at IS NULL AND endpoint IS NOT NULL AND p256dh IS NOT NULL AND auth IS NOT NULL)
       OR (revoked_at IS NOT NULL AND endpoint IS NULL AND p256dh IS NULL AND auth IS NULL))
 );
 CREATE TABLE public.owner_push_deliveries (
   lead_id integer NOT NULL, owner_id integer NOT NULL, subscription_id integer NOT NULL REFERENCES public.owner_push_subscriptions(id) ON DELETE CASCADE,
   state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent','failed','cancelled')),
   attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 4),
   next_attempt_at timestamptz NOT NULL DEFAULT now(), lease_until timestamptz, lease_token uuid,
   sent_at timestamptz, last_error text CHECK(last_error IN ('gone','permanent','temporary','attempts_exhausted','invalid_subscription')),
   PRIMARY KEY (lead_id, owner_id, subscription_id),
   FOREIGN KEY (lead_id, owner_id) REFERENCES public.owner_lead_inbox(lead_id,owner_id) ON DELETE CASCADE
 );
 CREATE INDEX owner_push_pending_idx ON public.owner_push_deliveries(state,next_attempt_at);
 CREATE FUNCTION public.owner_push_on_inbox() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
 BEGIN
   INSERT INTO public.owner_push_deliveries (lead_id,owner_id,subscription_id)
   SELECT NEW.lead_id, NEW.owner_id, s.id FROM public.owner_push_subscriptions s
   WHERE s.owner_id=NEW.owner_id AND s.revoked_at IS NULL
   ON CONFLICT DO NOTHING;
   RETURN NEW;
 END;
 $$;
 CREATE TRIGGER owner_push_on_inbox_insert AFTER INSERT ON public.owner_lead_inbox
   FOR EACH ROW EXECUTE FUNCTION public.owner_push_on_inbox();
 `);
}
export async function down({db}: MigrateDownArgs): Promise<void> {
 await db.execute(sql`DROP TRIGGER owner_push_on_inbox_insert ON public.owner_lead_inbox; DROP FUNCTION public.owner_push_on_inbox(); DROP TABLE public.owner_push_deliveries; DROP TABLE public.owner_push_subscriptions;`);
}
