import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

export const ROUTE_PLACE_SOURCE_MARKERS = {
  tables: [],
  constraints: [["places", "places_source_route_point_unique", "u", "UNIQUE (source_route_id, source_route_point_id)"]],
  columns: [
    ["places", "source_route_id"], ["places", "source_route_point_id"],
    ["_places_v", "version_source_route_id"], ["_places_v", "version_source_route_point_id"],
  ],
};
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "places" ADD COLUMN "source_route_id" numeric,
      ADD COLUMN "source_route_point_id" varchar,
      ADD CONSTRAINT "places_source_route_point_unique" UNIQUE ("source_route_id", "source_route_point_id");
    ALTER TABLE "_places_v" ADD COLUMN "version_source_route_id" numeric,
      ADD COLUMN "version_source_route_point_id" varchar;
  `);
}
// Native route/place versions retain references on application rollback.
export async function down(): Promise<void> {
  throw new Error("Route place source rollback retains editorial references; use prior application release and freeze route/place/selection edits.");
}
