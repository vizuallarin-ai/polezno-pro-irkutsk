import { sql } from "drizzle-orm";
import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-postgres";
/** Native fields only; no historical publication dates or editorial placement are backfilled. */
export const PLACEMENT_TABLES = [
 ["events","freshness_","enum_events_freshness_mode","nf_event_pin"],
 ["routes","freshness_","enum_routes_freshness_mode","nf_route_pin"],
 ["_routes_v","version_freshness_","enum__routes_v_version_freshness_mode","nf_route_v_pin"],
 ["articles","freshness_","enum_articles_freshness_mode","nf_article_pin"],
 ["_articles_v","version_freshness_","enum__articles_v_version_freshness_mode","nf_article_v_pin"],
 ["passport_pages_media_coverage","freshness_","enum_passport_pages_media_coverage_freshness_mode","nf_press_pin"],
 ["_passport_pages_v_version_media_coverage","freshness_","enum__passport_pages_v_version_media_coverage_freshness_mode","nf_press_v_pin"],
] as const;
export const PLACEMENT_COLUMNS = ["mode","announcement_at","pin_order","pin_until","revision","changed_at","changed_by"] as const;
export const FRESHNESS_MARKERS = {
 tables: [],
 columns: [...PLACEMENT_TABLES.flatMap(([table,prefix])=>PLACEMENT_COLUMNS.map(field=>[table,prefix+field])),
  ["routes","first_published_at"],["_routes_v","version_first_published_at"],["site_settings","home_freshness_enabled"],["_site_settings_v","version_home_freshness_enabled"],["public_headings","home_freshness_heading"],["_public_headings_v","version_home_freshness_heading"]],
 enums: PLACEMENT_TABLES.flatMap(([, ,kind])=>["auto","hidden","pinned"].map(mode=>[kind,mode])),
 defaults: [...PLACEMENT_TABLES.flatMap(([table,prefix,kind])=>[[table,prefix+"mode","'auto'::"+kind],[table,prefix+"revision","0"]]),
  ["site_settings","home_freshness_enabled","false"],["_site_settings_v","version_home_freshness_enabled","false"]],
 constraints: PLACEMENT_TABLES.map(([table,,,name])=>[table,name,"c"]),
};
export async function up({db}:MigrateUpArgs):Promise<void>{
 // All SQL identifiers are constant schema names above, not request data.
 for(const [table,prefix,kind,name] of PLACEMENT_TABLES){
  await db.execute(sql.raw(`
   DO $$ BEGIN CREATE TYPE public.${kind} AS ENUM ('auto','hidden','pinned'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
   ALTER TABLE public.${table}
    ADD COLUMN IF NOT EXISTS ${prefix}mode public.${kind} DEFAULT 'auto',
    ADD COLUMN IF NOT EXISTS ${prefix}announcement_at timestamp(3) with time zone,
    ADD COLUMN IF NOT EXISTS ${prefix}pin_order numeric,
    ADD COLUMN IF NOT EXISTS ${prefix}pin_until timestamp(3) with time zone,
    ADD COLUMN IF NOT EXISTS ${prefix}revision numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ${prefix}changed_at timestamp(3) with time zone,
    ADD COLUMN IF NOT EXISTS ${prefix}changed_by numeric;
   DO $$ BEGIN ALTER TABLE public.${table} ADD CONSTRAINT ${name} CHECK (${prefix}mode IS DISTINCT FROM 'pinned' OR
    (${prefix}pin_order IS NOT NULL AND ${prefix}pin_order IN (1,2) AND ${prefix}pin_until IS NOT NULL));
   EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  `));
 }
 await db.execute(sql`
   ALTER TABLE public.routes ADD COLUMN IF NOT EXISTS first_published_at timestamp(3) with time zone;
   ALTER TABLE public._routes_v ADD COLUMN IF NOT EXISTS version_first_published_at timestamp(3) with time zone;
   ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS home_freshness_enabled boolean DEFAULT false;
   ALTER TABLE public._site_settings_v ADD COLUMN IF NOT EXISTS version_home_freshness_enabled boolean DEFAULT false;
   ALTER TABLE public.public_headings ADD COLUMN IF NOT EXISTS home_freshness_heading varchar DEFAULT 'Новое на портале';
   ALTER TABLE public._public_headings_v ADD COLUMN IF NOT EXISTS version_home_freshness_heading varchar DEFAULT 'Новое на портале';
 `);
}
/** Down is rehearsal-only destructive when genuinely empty. Real rollback can use old app with additive columns. */
export async function down({db}:MigrateDownArgs):Promise<void>{
 for(const [table,prefix] of PLACEMENT_TABLES) await db.execute(sql.raw(`
  DO $$ BEGIN IF EXISTS (SELECT 1 FROM public.${table} WHERE
    COALESCE(${prefix}mode::text,'auto')<>'auto' OR ${prefix}announcement_at IS NOT NULL OR ${prefix}pin_order IS NOT NULL OR
    ${prefix}pin_until IS NOT NULL OR COALESCE(${prefix}revision,0)<>0 OR ${prefix}changed_at IS NOT NULL OR ${prefix}changed_by IS NOT NULL)
  THEN RAISE EXCEPTION 'NF2 rollback refused: editorial placement exists'; END IF; END $$;
 `));
 await db.execute(sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.routes WHERE first_published_at IS NOT NULL)
  OR EXISTS(SELECT 1 FROM public._routes_v WHERE version_first_published_at IS NOT NULL)
  OR EXISTS(SELECT 1 FROM public.site_settings WHERE home_freshness_enabled IS TRUE)
  OR EXISTS(SELECT 1 FROM public._site_settings_v WHERE version_home_freshness_enabled IS TRUE)
  OR EXISTS(SELECT 1 FROM public.public_headings WHERE COALESCE(home_freshness_heading,'Новое на портале')<>'Новое на портале')
  OR EXISTS(SELECT 1 FROM public._public_headings_v WHERE COALESCE(version_home_freshness_heading,'Новое на портале')<>'Новое на портале')
  THEN RAISE EXCEPTION 'NF2 rollback refused: publication or feature data exists'; END IF; END $$;`);
 for(const [table,prefix,kind,name] of PLACEMENT_TABLES)await db.execute(sql.raw(`ALTER TABLE public.${table} DROP CONSTRAINT IF EXISTS ${name},
  ${PLACEMENT_COLUMNS.map(field=>"DROP COLUMN IF EXISTS "+prefix+field).join(",")}; DROP TYPE IF EXISTS public.${kind};`));
 await db.execute(sql`ALTER TABLE public.routes DROP COLUMN IF EXISTS first_published_at;
 ALTER TABLE public._routes_v DROP COLUMN IF EXISTS version_first_published_at;
 ALTER TABLE public.site_settings DROP COLUMN IF EXISTS home_freshness_enabled;
 ALTER TABLE public._site_settings_v DROP COLUMN IF EXISTS version_home_freshness_enabled;
 ALTER TABLE public.public_headings DROP COLUMN IF EXISTS home_freshness_heading;
 ALTER TABLE public._public_headings_v DROP COLUMN IF EXISTS version_home_freshness_heading;`);
}