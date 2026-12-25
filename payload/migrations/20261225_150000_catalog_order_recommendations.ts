import { sql } from "drizzle-orm";
import { generateNKeysBetween } from "payload/shared";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

/** Names verified with exact 3.94.2 generate:db-schema at source 4b2d26d. */
const collections = [
  ["routes", "_routes_v", "title ASC, id ASC"],
  ["excursions", "_excursions_v", "updated_at DESC, id ASC"],
] as const;
export const CATALOG_ORDER_MARKERS = {
  tables: [],
  columns: collections.flatMap(([live, version]) => [[live,"_order"], [live,"recommended"], [version,"version__order"], [version,"version_recommended"]]),
  defaults: collections.flatMap(([live, version]) => [[live,"recommended","false"], [version,"version_recommended","false"]]),
};
export async function up({db}: MigrateUpArgs): Promise<void> {
  // No write via Payload hooks: preserve timestamps, native versions, status and all other data.
  // DDL deliberately fails on partial prior schema rather than reordering existing editorial keys.
  for (const [live, version, order] of collections) {
    await db.execute(sql.raw(`
      ALTER TABLE public.${live} ADD COLUMN _order varchar COLLATE "C",
        ADD COLUMN recommended boolean DEFAULT false;
      ALTER TABLE public.${version} ADD COLUMN version__order varchar COLLATE "C",
        ADD COLUMN version_recommended boolean DEFAULT false;
      CREATE INDEX "${live}__order_idx" ON public.${live} (_order);
      CREATE INDEX "${version}_version_version__order_idx" ON public.${version} (version__order);
    `));
    const result = await db.execute(sql.raw(`SELECT id FROM public.${live} ORDER BY ${order}`));
    const keys = generateNKeysBetween(null, null, result.rows.length);
    // Bind record ids and keys as parameters; identifiers are constant, verified names.
    for (let offset = 0; offset < keys.length; offset += 500) {
      const values = sql.join(keys.slice(offset, offset + 500).map((key, index) =>
        sql`(${Number(result.rows[offset+index].id)}::integer, ${key}::varchar)`), sql`,`);
      await db.execute(sql`UPDATE ${sql.raw("public."+live)} AS live SET _order=keys.key FROM (VALUES ${values}) AS keys(id,key) WHERE live.id=keys.id`);
    }
    await db.execute(sql.raw(`UPDATE public.${version} AS history SET version__order=live._order FROM public.${live} AS live WHERE history.parent_id=live.id`));
    // Orphan historical rows have no restorable record; leave their key null.
    // Ensure the live range is complete and exact native key ordering agrees with legacy order.
    const ordered = await db.execute(sql.raw(`SELECT id, _order FROM public.${live} ORDER BY _order ASC, id ASC`));
    if (ordered.rows.length !== result.rows.length || ordered.rows.some((row, index) => row.id !== result.rows[index].id || row._order !== keys[index])) {
      throw new Error("Catalog order backfill verification failed: "+live);
    }
  }
}
/** Additive rollback: old application ignores fields; never drop manual editorial choices. */
export async function down(): Promise<void> {
  throw new Error("Catalog order rollback retains editorial data; use prior application release.");
}