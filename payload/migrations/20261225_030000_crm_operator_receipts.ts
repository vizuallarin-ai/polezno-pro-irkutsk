import {sql,type MigrateUpArgs,type MigrateDownArgs} from "@payloadcms/db-postgres";
export async function up({db}:MigrateUpArgs):Promise<void>{
 await db.execute(sql`
 ALTER TABLE public.crm_lead_activity
   ADD COLUMN command_key_hash text,
   ADD COLUMN command_fingerprint text,
   ADD COLUMN effect text,
   ADD COLUMN previous_status text,
   ADD COLUMN current_status text,
   ADD COLUMN previous_coordinator_id integer,
   ADD COLUMN previous_next_contact_at timestamptz,
   ADD COLUMN previous_last_contact_at timestamptz,
   ADD COLUMN current_last_contact_at timestamptz,
   ADD COLUMN occurred_at timestamptz,
   ADD COLUMN contact_channel text,
   ADD COLUMN contact_outcome text;
 ALTER TABLE public.crm_lead_activity DROP CONSTRAINT crm_lead_activity_kind_check;
 ALTER TABLE public.crm_lead_activity ADD CONSTRAINT crm_lead_activity_kind_check CHECK(kind IN ('claim','assign','follow_up','decline','withdraw','contact_attempt','contact_received'));
 -- A nullable key remains distinct for legacy rows; the unique constraint is equivalent
 -- to an actor/key partial uniqueness guarantee for every actual command receipt.
 ALTER TABLE public.crm_lead_activity ADD CONSTRAINT crm_lead_activity_command_unique UNIQUE(actor_id,command_key_hash);
 ALTER TABLE public.crm_lead_activity ADD CONSTRAINT crm_lead_activity_command_protocol CHECK(
   (command_key_hash IS NULL AND command_fingerprint IS NULL AND effect IS NULL AND previous_status IS NULL AND current_status IS NULL
    AND previous_coordinator_id IS NULL AND previous_next_contact_at IS NULL AND previous_last_contact_at IS NULL AND current_last_contact_at IS NULL
    AND occurred_at IS NULL AND contact_channel IS NULL AND contact_outcome IS NULL AND kind IN ('claim','assign','follow_up','decline','withdraw'))
   OR (command_key_hash IS NOT NULL AND command_key_hash ~ '^[a-f0-9]{64}$' AND command_fingerprint IS NOT NULL AND command_fingerprint ~ '^[a-f0-9]{64}$'
     AND effect IS NOT NULL AND effect IN ('applied','noop') AND actor_id>0 AND lead_id>0
     AND previous_status IS NOT NULL AND previous_status IN ('new','in_progress','replied','booked','closed','declined','spam')
     AND current_status IS NOT NULL AND current_status IN ('new','in_progress','replied','booked','closed','declined','spam')
     AND (previous_coordinator_id IS NULL OR previous_coordinator_id>0) AND (coordinator_id IS NULL OR coordinator_id>0))
 );
 ALTER TABLE public.crm_lead_activity ADD CONSTRAINT crm_lead_activity_noop_consistency CHECK(effect IS DISTINCT FROM 'noop' OR (kind IN ('claim','assign','follow_up') AND previous_status=current_status AND previous_coordinator_id IS NOT DISTINCT FROM coordinator_id AND previous_next_contact_at IS NOT DISTINCT FROM next_contact_at AND previous_last_contact_at IS NOT DISTINCT FROM current_last_contact_at));
 ALTER TABLE public.crm_lead_activity ADD CONSTRAINT crm_lead_activity_contact_evidence CHECK(
   (kind NOT IN ('contact_attempt','contact_received') AND occurred_at IS NULL AND contact_channel IS NULL AND contact_outcome IS NULL)
   OR (kind IN ('contact_attempt','contact_received') AND effect='applied' AND occurred_at IS NOT NULL AND contact_channel IS NOT NULL
      AND contact_channel IN ('phone','email','telegram','max','whatsapp','in_person','other') AND contact_outcome IS NOT NULL
      AND ((kind='contact_attempt' AND contact_outcome IN ('no_response','unavailable','message_left','other_attempt')) OR (kind='contact_received' AND contact_outcome='customer_response')))
 );
 `);
}
export async function down({db}:MigrateDownArgs):Promise<void>{
 await db.execute(sql`
 DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.crm_lead_activity WHERE command_key_hash IS NOT NULL OR kind IN ('contact_attempt','contact_received'))
 THEN RAISE EXCEPTION 'CRM command/contact history exists; retain ledger'; END IF; END $$;
 ALTER TABLE public.crm_lead_activity DROP CONSTRAINT crm_lead_activity_contact_evidence, DROP CONSTRAINT crm_lead_activity_noop_consistency, DROP CONSTRAINT crm_lead_activity_command_protocol,
  DROP CONSTRAINT crm_lead_activity_command_unique, DROP CONSTRAINT crm_lead_activity_kind_check;
 ALTER TABLE public.crm_lead_activity ADD CONSTRAINT crm_lead_activity_kind_check CHECK(kind IN ('claim','assign','follow_up','decline','withdraw'));
 ALTER TABLE public.crm_lead_activity DROP COLUMN command_key_hash, DROP COLUMN command_fingerprint, DROP COLUMN effect,
  DROP COLUMN previous_status, DROP COLUMN current_status, DROP COLUMN previous_coordinator_id, DROP COLUMN previous_next_contact_at,
  DROP COLUMN previous_last_contact_at, DROP COLUMN current_last_contact_at, DROP COLUMN occurred_at, DROP COLUMN contact_channel, DROP COLUMN contact_outcome;
 `);
}
