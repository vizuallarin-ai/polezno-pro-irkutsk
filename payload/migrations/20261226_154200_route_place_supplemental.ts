import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

export const ROUTE_PLACE_SUPPLEMENTAL_MARKERS = {
  tables: [],
  columns: [["places", "source_route_supplemental"], ["_places_v", "version_source_route_supplemental"]],
  defaults: [["places", "source_route_supplemental", "false"], ["_places_v", "version_source_route_supplemental", "false"]],
};

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "places" ADD COLUMN "source_route_supplemental" boolean DEFAULT false;
    ALTER TABLE "_places_v" ADD COLUMN "version_source_route_supplemental" boolean DEFAULT false;
  `);
}
// Retain independent editorial data and the explicit relationship on application rollback.
export async function down(): Promise<void> {
  throw new Error("Supplemental route story rollback retains editorial data; use prior application release and freeze route/place/selection edits.");
}
