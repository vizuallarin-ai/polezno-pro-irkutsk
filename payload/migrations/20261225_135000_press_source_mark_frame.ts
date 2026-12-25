import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";
/** Row-local optional framing metadata; never replaces or rewrites media or publications. */
export async function up({db}:MigrateUpArgs):Promise<void>{
 await db.execute(sql`
 ALTER TABLE passport_pages_media_coverage ADD COLUMN IF NOT EXISTS source_mark_frame jsonb;
 ALTER TABLE _passport_pages_v_version_media_coverage ADD COLUMN IF NOT EXISTS source_mark_frame jsonb;
 `);
}
/** Keep additive data available on rollback to older runtime. */
export async function down():Promise<void>{}