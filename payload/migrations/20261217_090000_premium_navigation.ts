import { sql } from 'drizzle-orm';
import type { MigrateUpArgs } from '@payloadcms/db-postgres';

/** Adds CMS-controlled IA groups while retaining legacy values for compatibility. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(`ALTER TYPE "public"."enum_navigation_main_nav_placement" ADD VALUE IF NOT EXISTS 'explore'`));
  await db.execute(sql.raw(`ALTER TYPE "public"."enum_navigation_main_nav_placement" ADD VALUE IF NOT EXISTS 'opportunities'`));
  await db.execute(sql.raw(`ALTER TYPE "public"."enum_navigation_main_nav_placement" ADD VALUE IF NOT EXISTS 'keepsakes'`));
  await db.execute(sql.raw(`ALTER TYPE "public"."enum__navigation_v_version_main_nav_placement" ADD VALUE IF NOT EXISTS 'explore'`));
  await db.execute(sql.raw(`ALTER TYPE "public"."enum__navigation_v_version_main_nav_placement" ADD VALUE IF NOT EXISTS 'opportunities'`));
  await db.execute(sql.raw(`ALTER TYPE "public"."enum__navigation_v_version_main_nav_placement" ADD VALUE IF NOT EXISTS 'keepsakes'`));
  await db.execute(sql.raw(`ALTER TYPE "public"."enum_navigation_main_nav_item_id" ADD VALUE IF NOT EXISTS 'contact'`));
  await db.execute(sql.raw(`ALTER TYPE "public"."enum__navigation_v_version_main_nav_item_id" ADD VALUE IF NOT EXISTS 'contact'`));
}

/** Additive enum labels are retained to preserve historical navigation versions. */
export async function down(): Promise<void> {
  // No destructive rollback for enum labels referenced by saved CMS versions.
}
