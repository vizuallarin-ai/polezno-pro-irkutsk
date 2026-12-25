import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";
/** Additive native gallery + existing press placement. Never seeds or republishes content. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
 await db.execute(sql`
 ALTER TYPE public.enum_navigation_main_nav_item_id ADD VALUE IF NOT EXISTS 'press';
 ALTER TYPE public.enum__navigation_v_version_main_nav_item_id ADD VALUE IF NOT EXISTS 'press';
 DO $$ BEGIN CREATE TYPE enum_passport_pages_gallery_fit AS ENUM ('contain','cover'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
 DO $$ BEGIN CREATE TYPE enum__passport_pages_v_version_gallery_fit AS ENUM ('contain','cover'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
 DO $$ BEGIN CREATE TYPE enum_passport_pages_media_coverage_topic AS ENUM ('passport','project','excursions','events','other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
 DO $$ BEGIN CREATE TYPE enum__passport_pages_v_version_media_coverage_topic AS ENUM ('passport','project','excursions','events','other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
 CREATE TABLE IF NOT EXISTS passport_pages_gallery (
 _order integer NOT NULL,_parent_id integer NOT NULL REFERENCES passport_pages(id) ON DELETE CASCADE,
 id varchar PRIMARY KEY,image_id integer REFERENCES media(id) ON DELETE SET NULL,
 caption varchar,fit enum_passport_pages_gallery_fit NOT NULL DEFAULT 'contain',x numeric DEFAULT 50,y numeric DEFAULT 50,zoom numeric DEFAULT 1);
 CREATE TABLE IF NOT EXISTS _passport_pages_v_version_gallery (
 _order integer NOT NULL,_parent_id integer NOT NULL REFERENCES _passport_pages_v(id) ON DELETE CASCADE,
 id serial PRIMARY KEY,_uuid varchar,image_id integer REFERENCES media(id) ON DELETE SET NULL,
 caption varchar,fit enum__passport_pages_v_version_gallery_fit NOT NULL DEFAULT 'contain',x numeric DEFAULT 50,y numeric DEFAULT 50,zoom numeric DEFAULT 1);
 CREATE INDEX IF NOT EXISTS passport_gallery_parent_idx ON passport_pages_gallery(_parent_id,_order);
 CREATE INDEX IF NOT EXISTS passport_gallery_version_parent_idx ON _passport_pages_v_version_gallery(_parent_id,_order);
 CREATE INDEX IF NOT EXISTS passport_gallery_image_idx ON passport_pages_gallery(image_id);
 CREATE INDEX IF NOT EXISTS passport_gallery_version_image_idx ON _passport_pages_v_version_gallery(image_id);
 ALTER TABLE passport_pages_media_coverage ADD COLUMN IF NOT EXISTS topic enum_passport_pages_media_coverage_topic;
 ALTER TABLE _passport_pages_v_version_media_coverage ADD COLUMN IF NOT EXISTS topic enum__passport_pages_v_version_media_coverage_topic;
 ALTER TABLE passport_pages_media_coverage ADD COLUMN IF NOT EXISTS source_mark_id integer REFERENCES media(id) ON DELETE SET NULL;
 ALTER TABLE _passport_pages_v_version_media_coverage ADD COLUMN IF NOT EXISTS source_mark_id integer REFERENCES media(id) ON DELETE SET NULL;
 CREATE INDEX IF NOT EXISTS passport_press_mark_idx ON passport_pages_media_coverage(source_mark_id);
 CREATE INDEX IF NOT EXISTS passport_press_version_mark_idx ON _passport_pages_v_version_media_coverage(source_mark_id);
 `);
}
/** Retain additive data and enum values so an older application can roll back without data loss. */
export async function down(): Promise<void> {}
