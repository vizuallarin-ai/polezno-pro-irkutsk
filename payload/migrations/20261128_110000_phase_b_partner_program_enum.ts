import { sql } from 'drizzle-orm';
import type { MigrateUpArgs } from '@payloadcms/db-postgres';

/** Add the passport partnership task already accepted by the CRM form. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TYPE "public"."enum_leads_task_type"
      ADD VALUE IF NOT EXISTS 'partner_program';
  `);
}

/** PostgreSQL enum labels are intentionally retained on down to avoid destructive schema changes. */
export async function down(): Promise<void> {
  // Additive enum label; removing it could invalidate existing CRM records.
}
