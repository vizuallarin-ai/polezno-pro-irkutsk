import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

export const EXCURSION_CARD_PRESENTATION_MARKERS = {
  tables: [],
  columns: [["excursions", "card_presentation"], ["_excursions_v", "version_card_presentation"]],
};

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "excursions" ADD COLUMN "card_presentation" jsonb;
    ALTER TABLE "_excursions_v" ADD COLUMN "version_card_presentation" jsonb;
  `);
}

export async function down(): Promise<void> {
  throw new Error("Excursion card presentation rollback retains editorial data; use the prior application release.");
}
