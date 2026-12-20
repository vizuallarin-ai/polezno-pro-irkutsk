import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "partners"
      ADD COLUMN IF NOT EXISTS "stamp_image_id" integer CONSTRAINT "partners_stamp_image_id_media_id_fk" REFERENCES "media"("id") ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS "stamp_location" varchar,
      ADD COLUMN IF NOT EXISTS "opening_hours" varchar,
      ADD COLUMN IF NOT EXISTS "latitude" numeric,
      ADD COLUMN IF NOT EXISTS "longitude" numeric;
    ALTER TABLE "_partners_v"
      ADD COLUMN IF NOT EXISTS "version_stamp_image_id" integer CONSTRAINT "_partners_v_version_stamp_image_id_media_id_fk" REFERENCES "media"("id") ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS "version_stamp_location" varchar,
      ADD COLUMN IF NOT EXISTS "version_opening_hours" varchar,
      ADD COLUMN IF NOT EXISTS "version_latitude" numeric,
      ADD COLUMN IF NOT EXISTS "version_longitude" numeric;
    CREATE INDEX IF NOT EXISTS "partners_stamp_image_idx" ON "partners" ("stamp_image_id");
    CREATE INDEX IF NOT EXISTS "_partners_v_version_version_stamp_image_idx"
      ON "_partners_v" ("version_stamp_image_id");
  `);
}

/** Retain stamp data and its history if an earlier application version is restored. */
export async function down(): Promise<void> {}
