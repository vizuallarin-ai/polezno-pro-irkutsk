import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

/** Additive only. Existing descriptions retain previous display behavior. */
const tables = ["routes_route_points", "_routes_v_version_route_points"] as const;
export const ROUTE_POINT_AUTHOR_TEXT_MARKERS = {
  tables: [],
  columns: tables.flatMap(table => ["description_verbatim", "editorial_note", "editorial_note_source"].map(column => [table, column])),
  defaults: tables.map(table => [table, "description_verbatim", "false"]),
};

export async function up({db}: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "routes_route_points"
      ADD COLUMN "description_verbatim" boolean DEFAULT false,
      ADD COLUMN "editorial_note" varchar,
      ADD COLUMN "editorial_note_source" varchar;
    ALTER TABLE "_routes_v_version_route_points"
      ADD COLUMN "description_verbatim" boolean DEFAULT false,
      ADD COLUMN "editorial_note" varchar,
      ADD COLUMN "editorial_note_source" varchar;
  `);
}

/** Keep editorial data on app rollback; never silently drop authored content. */
export async function down(): Promise<void> {
  throw new Error("Route point author mode rollback retains editorial data; use prior application release.");
}
