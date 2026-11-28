import { sql } from 'drizzle-orm';
import type { MigrateUpArgs } from '@payloadcms/db-postgres';

// PostgreSQL enums are independent for documents and their Payload versions.
// Commit this additive migration before writing either newly supported format.
export const phaseAFormatStatements = [
  'ALTER TYPE "public"."enum_excursions_format" ADD VALUE IF NOT EXISTS \'automobile\';',
  'ALTER TYPE "public"."enum_excursions_format" ADD VALUE IF NOT EXISTS \'cycling\';',
  'ALTER TYPE "public"."enum__excursions_v_version_format" ADD VALUE IF NOT EXISTS \'automobile\';',
  'ALTER TYPE "public"."enum__excursions_v_version_format" ADD VALUE IF NOT EXISTS \'cycling\';',
];

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const statement of phaseAFormatStatements) {
    await db.execute(sql.raw(statement));
  }
}

// Removing enum values could invalidate content and its revision history.
export async function down(): Promise<void> {
  // Forward-only: retain the additive enum values during application rollback.
}
