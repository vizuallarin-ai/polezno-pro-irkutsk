import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";
/** Existing hidden full_description remains unchanged; only explicit new flag exposes reviewed program. */
export async function up({db}:MigrateUpArgs):Promise<void>{
 await db.execute(sql`ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle varchar;
 ALTER TABLE events ADD COLUMN IF NOT EXISTS show_full_description boolean DEFAULT false;`);
}
/** Retain optional fields and flag on app rollback to preserve editor data. */
export async function down():Promise<void>{}
