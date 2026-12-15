import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_baikal_body" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_baikal_photo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_baikal_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_club_title" varchar DEFAULT 'Клуб отчаянных краеведов';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_club_description" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_club_body" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_club_photo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_club_cta_label" varchar DEFAULT 'Узнать о клубе';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_club_visible" boolean DEFAULT false;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_baikal_body" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_baikal_photo_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_baikal_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_club_title" varchar DEFAULT 'Клуб отчаянных краеведов';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_club_description" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_club_body" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_club_photo_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_club_cta_label" varchar DEFAULT 'Узнать о клубе';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_club_visible" boolean DEFAULT false;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_content_sections_club_photo_id_photos_id_fk" FOREIGN KEY ("home_content_sections_club_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_content_sections_baikal_photo_id_02a808d1_fk" FOREIGN KEY ("home_content_sections_baikal_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_home_content_sections_baik_cbb09834_fk" FOREIGN KEY ("version_home_content_sections_baikal_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_home_content_sections_club_0af71a50_fk" FOREIGN KEY ("version_home_content_sections_club_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "site_settings_home_content_sections_baikal_home_content__idx" ON "site_settings" USING btree ("home_content_sections_baikal_photo_id");
  CREATE INDEX "site_settings_home_content_sections_club_home_content_se_idx" ON "site_settings" USING btree ("home_content_sections_club_photo_id");
  CREATE INDEX "_site_settings_v_version_home_content_sections_baikal_ve_idx" ON "_site_settings_v" USING btree ("version_home_content_sections_baikal_photo_id");
  CREATE INDEX "_site_settings_v_version_home_content_sections_club_vers_idx" ON "_site_settings_v" USING btree ("version_home_content_sections_club_photo_id");`)
}

export async function down(): Promise<void> {
  // Keep the additive content schema on application rollback to preserve owner edits.
}
