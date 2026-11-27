import { sql } from 'drizzle-orm';
import type { MigrateUpArgs } from '@payloadcms/db-postgres';

export const phaseASchemaStatements = [
  'ALTER TABLE "excursions" ADD COLUMN IF NOT EXISTS "owner_content_id" varchar;',
  'ALTER TABLE "_excursions_v" ADD COLUMN IF NOT EXISTS "version_owner_content_id" varchar;',
  'ALTER TABLE "excursions" ADD COLUMN IF NOT EXISTS "source_reference" varchar;',
  'ALTER TABLE "_excursions_v" ADD COLUMN IF NOT EXISTS "version_source_reference" varchar;',
  'ALTER TABLE "excursions" ADD COLUMN IF NOT EXISTS "duration_text" varchar;',
  'ALTER TABLE "_excursions_v" ADD COLUMN IF NOT EXISTS "version_duration_text" varchar;',
  'ALTER TABLE "excursions" ADD COLUMN IF NOT EXISTS "meeting_point" varchar;',
  'ALTER TABLE "_excursions_v" ADD COLUMN IF NOT EXISTS "version_meeting_point" varchar;',
  'ALTER TABLE "excursions" ADD COLUMN IF NOT EXISTS "transport" varchar;',
  'ALTER TABLE "_excursions_v" ADD COLUMN IF NOT EXISTS "version_transport" varchar;',
  'ALTER TABLE "excursions" ADD COLUMN IF NOT EXISTS "pricing_details" varchar;',
  'ALTER TABLE "_excursions_v" ADD COLUMN IF NOT EXISTS "version_pricing_details" varchar;',
  'ALTER TABLE "excursions" ADD COLUMN IF NOT EXISTS "owner_terms_confirmed" boolean DEFAULT false;',
  'ALTER TABLE "_excursions_v" ADD COLUMN IF NOT EXISTS "version_owner_terms_confirmed" boolean DEFAULT false;',
  'CREATE UNIQUE INDEX IF NOT EXISTS "excursions_owner_content_id_idx" ON "excursions" USING btree ("owner_content_id");',
  'CREATE INDEX IF NOT EXISTS "_excursions_v_version_version_owner_content_id_idx" ON "_excursions_v" USING btree ("version_owner_content_id");',
  "CREATE TYPE \"public\".\"enum_excursions_pricing_options_price_unit\" AS ENUM('group', 'person', 'request');",
  "CREATE TYPE \"public\".\"enum__excursions_v_version_pricing_options_price_unit\" AS ENUM('group', 'person', 'request');",
  "CREATE TYPE \"public\".\"enum_business_services_status\" AS ENUM('draft', 'published', 'hidden', 'archived');",
  "CREATE TYPE \"public\".\"enum__business_services_v_version_status\" AS ENUM('draft', 'published', 'hidden', 'archived');",
  "CREATE TABLE \"excursions_pricing_options\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" varchar PRIMARY KEY NOT NULL,\n\t\"variant_name\" varchar,\n\t\"duration_text\" varchar,\n\t\"price_amount\" numeric,\n\t\"price_unit\" \"enum_excursions_pricing_options_price_unit\" DEFAULT 'group' NOT NULL,\n\t\"group_size\" varchar,\n\t\"additional_price_amount\" numeric,\n\t\"additional_after_participants\" numeric,\n\t\"conditions\" varchar\n);\n",
  "CREATE TABLE \"_excursions_v_version_pricing_options\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"variant_name\" varchar,\n\t\"duration_text\" varchar,\n\t\"price_amount\" numeric,\n\t\"price_unit\" \"enum__excursions_v_version_pricing_options_price_unit\" DEFAULT 'group' NOT NULL,\n\t\"group_size\" varchar,\n\t\"additional_price_amount\" numeric,\n\t\"additional_after_participants\" numeric,\n\t\"conditions\" varchar,\n\t\"_uuid\" varchar\n);\n",
  "CREATE TABLE \"business_services\" (\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"business_service_id\" varchar NOT NULL,\n\t\"slug\" varchar NOT NULL,\n\t\"number\" varchar NOT NULL,\n\t\"task_type\" varchar NOT NULL,\n\t\"status\" \"enum_business_services_status\" DEFAULT 'draft' NOT NULL,\n\t\"title\" varchar NOT NULL,\n\t\"subtitle\" varchar,\n\t\"description\" varchar NOT NULL,\n\t\"conditions\" varchar DEFAULT 'Условия по запросу.',\n\t\"tags_text\" varchar,\n\t\"examples_text\" varchar,\n\t\"updated_at\" timestamp(3) with time zone DEFAULT now() NOT NULL,\n\t\"created_at\" timestamp(3) with time zone DEFAULT now() NOT NULL\n);\n",
  "CREATE TABLE \"_business_services_v\" (\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"parent_id\" integer,\n\t\"version_business_service_id\" varchar NOT NULL,\n\t\"version_slug\" varchar NOT NULL,\n\t\"version_number\" varchar NOT NULL,\n\t\"version_task_type\" varchar NOT NULL,\n\t\"version_status\" \"enum__business_services_v_version_status\" DEFAULT 'draft' NOT NULL,\n\t\"version_title\" varchar NOT NULL,\n\t\"version_subtitle\" varchar,\n\t\"version_description\" varchar NOT NULL,\n\t\"version_conditions\" varchar DEFAULT 'Условия по запросу.',\n\t\"version_tags_text\" varchar,\n\t\"version_examples_text\" varchar,\n\t\"version_updated_at\" timestamp(3) with time zone,\n\t\"version_created_at\" timestamp(3) with time zone,\n\t\"created_at\" timestamp(3) with time zone DEFAULT now() NOT NULL,\n\t\"updated_at\" timestamp(3) with time zone DEFAULT now() NOT NULL\n);\n",
  "ALTER TABLE \"excursions\" ADD COLUMN \"booking_cta\" varchar DEFAULT 'Записаться на экскурсию';",
  "ALTER TABLE \"_excursions_v\" ADD COLUMN \"version_booking_cta\" varchar DEFAULT 'Записаться на экскурсию';",
  "ALTER TABLE \"photos\" ADD COLUMN \"is_home_hero\" boolean DEFAULT false;",
  "ALTER TABLE \"_photos_v\" ADD COLUMN \"version_is_home_hero\" boolean DEFAULT false;",
  "ALTER TABLE \"media\" ADD COLUMN \"owner_media_id\" varchar;",
  "ALTER TABLE \"media\" ADD COLUMN \"source_reference\" varchar;",
  "ALTER TABLE \"payload_locked_documents_rels\" ADD COLUMN \"business_services_id\" integer;",
  "ALTER TABLE \"excursions_pricing_options\" ADD CONSTRAINT \"excursions_pricing_options_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"public\".\"excursions\"(\"id\") ON DELETE cascade ON UPDATE no action;",
  "ALTER TABLE \"_excursions_v_version_pricing_options\" ADD CONSTRAINT \"_excursions_v_version_pricing_options_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"public\".\"_excursions_v\"(\"id\") ON DELETE cascade ON UPDATE no action;",
  "ALTER TABLE \"_business_services_v\" ADD CONSTRAINT \"_business_services_v_parent_id_business_services_id_fk\" FOREIGN KEY (\"parent_id\") REFERENCES \"public\".\"business_services\"(\"id\") ON DELETE set null ON UPDATE no action;",
  "CREATE INDEX \"excursions_pricing_options_order_idx\" ON \"excursions_pricing_options\" USING btree (\"_order\");",
  "CREATE INDEX \"excursions_pricing_options_parent_id_idx\" ON \"excursions_pricing_options\" USING btree (\"_parent_id\");",
  "CREATE INDEX \"_excursions_v_version_pricing_options_order_idx\" ON \"_excursions_v_version_pricing_options\" USING btree (\"_order\");",
  "CREATE INDEX \"_excursions_v_version_pricing_options_parent_id_idx\" ON \"_excursions_v_version_pricing_options\" USING btree (\"_parent_id\");",
  "CREATE UNIQUE INDEX \"business_services_business_service_id_idx\" ON \"business_services\" USING btree (\"business_service_id\");",
  "CREATE UNIQUE INDEX \"business_services_slug_idx\" ON \"business_services\" USING btree (\"slug\");",
  "CREATE INDEX \"business_services_updated_at_idx\" ON \"business_services\" USING btree (\"updated_at\");",
  "CREATE INDEX \"business_services_created_at_idx\" ON \"business_services\" USING btree (\"created_at\");",
  "CREATE INDEX \"_business_services_v_parent_idx\" ON \"_business_services_v\" USING btree (\"parent_id\");",
  "CREATE INDEX \"_business_services_v_version_version_business_service_id_idx\" ON \"_business_services_v\" USING btree (\"version_business_service_id\");",
  "CREATE INDEX \"_business_services_v_version_version_slug_idx\" ON \"_business_services_v\" USING btree (\"version_slug\");",
  "CREATE INDEX \"_business_services_v_version_version_updated_at_idx\" ON \"_business_services_v\" USING btree (\"version_updated_at\");",
  "CREATE INDEX \"_business_services_v_version_version_created_at_idx\" ON \"_business_services_v\" USING btree (\"version_created_at\");",
  "CREATE INDEX \"_business_services_v_created_at_idx\" ON \"_business_services_v\" USING btree (\"created_at\");",
  "CREATE INDEX \"_business_services_v_updated_at_idx\" ON \"_business_services_v\" USING btree (\"updated_at\");",
  "ALTER TABLE \"payload_locked_documents_rels\" ADD CONSTRAINT \"payload_locked_documents_rels_business_services_fk\" FOREIGN KEY (\"business_services_id\") REFERENCES \"public\".\"business_services\"(\"id\") ON DELETE cascade ON UPDATE no action;",
  "CREATE UNIQUE INDEX \"media_owner_media_id_idx\" ON \"media\" USING btree (\"owner_media_id\");",
  "CREATE INDEX \"payload_locked_documents_rels_business_services_id_idx\" ON \"payload_locked_documents_rels\" USING btree (\"business_services_id\");"
];

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const statement of phaseASchemaStatements) {
    await db.execute(sql.raw(statement));
  }
}

// Phase A is additive. Keep schema on rollback so newer content and admin edits survive.
export async function down(): Promise<void> {
  // Intentionally forward-only. Roll back the application while retaining additive schema.
}
