import { sql } from 'drizzle-orm';
import type { MigrateUpArgs } from '@payloadcms/db-postgres';

/** Расширяет enum статуса версии статьи значениями из редакционного статуса. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(
    `ALTER TYPE "public"."enum__articles_v_version_status" ADD VALUE IF NOT EXISTS 'hidden'`,
  ));
  await db.execute(sql.raw(
    `ALTER TYPE "public"."enum__articles_v_version_status" ADD VALUE IF NOT EXISTS 'archived'`,
  ));
}

// Значения PostgreSQL enum нельзя безопасно удалить при возможном использовании.
export async function down(): Promise<void> {
  // Аддитивная миграция остаётся после отката приложения.
}
