import { sql } from 'drizzle-orm';
import type { MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_partners_status" AS ENUM('draft', 'published', 'hidden', 'archived');
  CREATE TYPE "public"."enum__partners_v_version_status" AS ENUM('draft', 'published', 'hidden', 'archived');
  CREATE TYPE "public"."enum_passport_categories_status" AS ENUM('draft', 'published', 'hidden', 'archived');
  CREATE TYPE "public"."enum__passport_categories_v_version_status" AS ENUM('draft', 'published', 'hidden', 'archived');
  CREATE TYPE "public"."enum_passport_pages_key" AS ENUM('project', 'adult', 'child');
  CREATE TYPE "public"."enum_passport_pages_status" AS ENUM('draft', 'published', 'hidden', 'archived');
  CREATE TYPE "public"."enum__passport_pages_v_version_key" AS ENUM('project', 'adult', 'child');
  CREATE TYPE "public"."enum__passport_pages_v_version_status" AS ENUM('draft', 'published', 'hidden', 'archived');
  CREATE TABLE "_partners_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_name" varchar NOT NULL,
    "version_logo_id" integer,
    "version_url" varchar,
    "version_order" numeric DEFAULT 0,
    "version_status" "enum__partners_v_version_status" DEFAULT 'draft' NOT NULL,
    "version_category_id" integer,
    "version_description" varchar,
    "version_address" varchar,
    "version_adult" boolean DEFAULT false,
    "version_child" boolean DEFAULT false,
    "version_stamp_conditions" varchar,
    "version_benefits" varchar,
    "version_benefit_conditions" varchar,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "passport_categories" (
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "slug" varchar NOT NULL,
    "order" numeric DEFAULT 0,
    "status" "enum_passport_categories_status" DEFAULT 'draft' NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "_passport_categories_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_name" varchar NOT NULL,
    "version_slug" varchar NOT NULL,
    "version_order" numeric DEFAULT 0,
    "version_status" "enum__passport_categories_v_version_status" DEFAULT 'draft' NOT NULL,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "passport_pages" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" "enum_passport_pages_key" NOT NULL,
    "status" "enum_passport_pages_status" DEFAULT 'draft' NOT NULL,
    "title" varchar NOT NULL,
    "summary" varchar,
    "description" varchar,
    "rules" varchar,
    "hero_image_id" integer,
    "purchase_text" varchar,
    "purchase_url" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "passport_pages_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "routes_id" integer,
    "places_id" integer,
    "articles_id" integer
  );

  CREATE TABLE "_passport_pages_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_key" "enum__passport_pages_v_version_key" NOT NULL,
    "version_status" "enum__passport_pages_v_version_status" DEFAULT 'draft' NOT NULL,
    "version_title" varchar NOT NULL,
    "version_summary" varchar,
    "version_description" varchar,
    "version_rules" varchar,
    "version_hero_image_id" integer,
    "version_purchase_text" varchar,
    "version_purchase_url" varchar,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "_passport_pages_v_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "routes_id" integer,
    "places_id" integer,
    "articles_id" integer
  );

  ALTER TABLE "partners" ALTER COLUMN "logo_id" DROP NOT NULL;
  ALTER TABLE "partners" ADD COLUMN "status" "enum_partners_status" DEFAULT 'draft' NOT NULL;
  ALTER TABLE "partners" ADD COLUMN "category_id" integer;
  ALTER TABLE "partners" ADD COLUMN "description" varchar;
  ALTER TABLE "partners" ADD COLUMN "address" varchar;
  ALTER TABLE "partners" ADD COLUMN "adult" boolean DEFAULT false;
  ALTER TABLE "partners" ADD COLUMN "child" boolean DEFAULT false;
  ALTER TABLE "partners" ADD COLUMN "stamp_conditions" varchar;
  ALTER TABLE "partners" ADD COLUMN "benefits" varchar;
  ALTER TABLE "partners" ADD COLUMN "benefit_conditions" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "passport_categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "passport_pages_id" integer;
  ALTER TABLE "_partners_v" ADD CONSTRAINT "_partners_v_parent_id_partners_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_partners_v" ADD CONSTRAINT "_partners_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_partners_v" ADD CONSTRAINT "_partners_v_version_category_id_passport_categories_id_fk" FOREIGN KEY ("version_category_id") REFERENCES "public"."passport_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_passport_categories_v" ADD CONSTRAINT "_passport_categories_v_parent_id_passport_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."passport_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "passport_pages" ADD CONSTRAINT "passport_pages_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "passport_pages_rels" ADD CONSTRAINT "passport_pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."passport_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "passport_pages_rels" ADD CONSTRAINT "passport_pages_rels_routes_fk" FOREIGN KEY ("routes_id") REFERENCES "public"."routes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "passport_pages_rels" ADD CONSTRAINT "passport_pages_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "passport_pages_rels" ADD CONSTRAINT "passport_pages_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_passport_pages_v" ADD CONSTRAINT "_passport_pages_v_parent_id_passport_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."passport_pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_passport_pages_v" ADD CONSTRAINT "_passport_pages_v_version_hero_image_id_media_id_fk" FOREIGN KEY ("version_hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_passport_pages_v_rels" ADD CONSTRAINT "_passport_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_passport_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_passport_pages_v_rels" ADD CONSTRAINT "_passport_pages_v_rels_routes_fk" FOREIGN KEY ("routes_id") REFERENCES "public"."routes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_passport_pages_v_rels" ADD CONSTRAINT "_passport_pages_v_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_passport_pages_v_rels" ADD CONSTRAINT "_passport_pages_v_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "_partners_v_parent_idx" ON "_partners_v" USING btree ("parent_id");
  CREATE INDEX "_partners_v_version_version_logo_idx" ON "_partners_v" USING btree ("version_logo_id");
  CREATE INDEX "_partners_v_version_version_category_idx" ON "_partners_v" USING btree ("version_category_id");
  CREATE INDEX "_partners_v_version_version_updated_at_idx" ON "_partners_v" USING btree ("version_updated_at");
  CREATE INDEX "_partners_v_version_version_created_at_idx" ON "_partners_v" USING btree ("version_created_at");
  CREATE INDEX "_partners_v_created_at_idx" ON "_partners_v" USING btree ("created_at");
  CREATE INDEX "_partners_v_updated_at_idx" ON "_partners_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "passport_categories_slug_idx" ON "passport_categories" USING btree ("slug");
  CREATE INDEX "passport_categories_updated_at_idx" ON "passport_categories" USING btree ("updated_at");
  CREATE INDEX "passport_categories_created_at_idx" ON "passport_categories" USING btree ("created_at");
  CREATE INDEX "_passport_categories_v_parent_idx" ON "_passport_categories_v" USING btree ("parent_id");
  CREATE INDEX "_passport_categories_v_version_version_slug_idx" ON "_passport_categories_v" USING btree ("version_slug");
  CREATE INDEX "_passport_categories_v_version_version_updated_at_idx" ON "_passport_categories_v" USING btree ("version_updated_at");
  CREATE INDEX "_passport_categories_v_version_version_created_at_idx" ON "_passport_categories_v" USING btree ("version_created_at");
  CREATE INDEX "_passport_categories_v_created_at_idx" ON "_passport_categories_v" USING btree ("created_at");
  CREATE INDEX "_passport_categories_v_updated_at_idx" ON "_passport_categories_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "passport_pages_key_idx" ON "passport_pages" USING btree ("key");
  CREATE INDEX "passport_pages_hero_image_idx" ON "passport_pages" USING btree ("hero_image_id");
  CREATE INDEX "passport_pages_updated_at_idx" ON "passport_pages" USING btree ("updated_at");
  CREATE INDEX "passport_pages_created_at_idx" ON "passport_pages" USING btree ("created_at");
  CREATE INDEX "passport_pages_rels_order_idx" ON "passport_pages_rels" USING btree ("order");
  CREATE INDEX "passport_pages_rels_parent_idx" ON "passport_pages_rels" USING btree ("parent_id");
  CREATE INDEX "passport_pages_rels_path_idx" ON "passport_pages_rels" USING btree ("path");
  CREATE INDEX "passport_pages_rels_routes_id_idx" ON "passport_pages_rels" USING btree ("routes_id");
  CREATE INDEX "passport_pages_rels_places_id_idx" ON "passport_pages_rels" USING btree ("places_id");
  CREATE INDEX "passport_pages_rels_articles_id_idx" ON "passport_pages_rels" USING btree ("articles_id");
  CREATE INDEX "_passport_pages_v_parent_idx" ON "_passport_pages_v" USING btree ("parent_id");
  CREATE INDEX "_passport_pages_v_version_version_key_idx" ON "_passport_pages_v" USING btree ("version_key");
  CREATE INDEX "_passport_pages_v_version_version_hero_image_idx" ON "_passport_pages_v" USING btree ("version_hero_image_id");
  CREATE INDEX "_passport_pages_v_version_version_updated_at_idx" ON "_passport_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_passport_pages_v_version_version_created_at_idx" ON "_passport_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_passport_pages_v_created_at_idx" ON "_passport_pages_v" USING btree ("created_at");
  CREATE INDEX "_passport_pages_v_updated_at_idx" ON "_passport_pages_v" USING btree ("updated_at");
  CREATE INDEX "_passport_pages_v_rels_order_idx" ON "_passport_pages_v_rels" USING btree ("order");
  CREATE INDEX "_passport_pages_v_rels_parent_idx" ON "_passport_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_passport_pages_v_rels_path_idx" ON "_passport_pages_v_rels" USING btree ("path");
  CREATE INDEX "_passport_pages_v_rels_routes_id_idx" ON "_passport_pages_v_rels" USING btree ("routes_id");
  CREATE INDEX "_passport_pages_v_rels_places_id_idx" ON "_passport_pages_v_rels" USING btree ("places_id");
  CREATE INDEX "_passport_pages_v_rels_articles_id_idx" ON "_passport_pages_v_rels" USING btree ("articles_id");
  ALTER TABLE "partners" ADD CONSTRAINT "partners_category_id_passport_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."passport_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_passport_categories_fk" FOREIGN KEY ("passport_categories_id") REFERENCES "public"."passport_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_passport_pages_fk" FOREIGN KEY ("passport_pages_id") REFERENCES "public"."passport_pages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "partners_category_idx" ON "partners" USING btree ("category_id");
  CREATE INDEX "payload_locked_documents_rels_passport_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("passport_categories_id");
  CREATE INDEX "payload_locked_documents_rels_passport_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("passport_pages_id");`)
}

export async function down(): Promise<void> {
  throw new Error('Phase B passport migration is additive; restore from a verified backup if rollback is required.');
}
