import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

export const ROUTE_CARD_PRESENTATION_MARKERS = {
  tables: [],
  columns: [["routes", "card_presentation"], ["_routes_v", "version_card_presentation"]],
};

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "routes" ADD COLUMN "card_presentation" jsonb;
    ALTER TABLE "_routes_v" ADD COLUMN "version_card_presentation" jsonb;
  `);
}

// Old application releases can ignore the additive columns; do not destroy editor data.
export async function down(): Promise<void> {
  throw new Error("Route card presentation rollback retains editorial data; use the prior application release.");
}
