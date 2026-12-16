import { MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "site_settings_rels" ADD COLUMN "places_id" integer;
    ALTER TABLE "_site_settings_v_rels" ADD COLUMN "places_id" integer;
    ALTER TABLE "site_settings_rels" ADD CONSTRAINT "site_settings_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_site_settings_v_rels" ADD CONSTRAINT "_site_settings_v_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX "site_settings_rels_places_id_idx" ON "site_settings_rels" USING btree ("places_id");
    CREATE INDEX "_site_settings_v_rels_places_id_idx" ON "_site_settings_v_rels" USING btree ("places_id");
    INSERT INTO "site_settings_rels" ("order", "parent_id", "path", "places_id")
    SELECT row_number() OVER (PARTITION BY s.id ORDER BY approved.id), s.id,
           'homeContent.sections.places', approved.id
    FROM "site_settings" s
    CROSS JOIN (
      SELECT DISTINCT place.id
      FROM "places" place
      JOIN "passport_pages_rels" rel ON rel.places_id = place.id AND rel.path = 'places'
      JOIN "passport_pages" page ON page.id = rel.parent_id AND page.status = 'published'
    ) approved
    WHERE NOT EXISTS (
      SELECT 1 FROM "site_settings_rels" existing
      WHERE existing.parent_id = s.id AND existing.path = 'homeContent.sections.places'
    );
  `);
}

export async function down(): Promise<void> {
  // Preserve owner selections when rolling back application code.
}
