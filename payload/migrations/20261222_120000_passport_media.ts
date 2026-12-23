import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
ALTER TABLE passport_pages ADD COLUMN IF NOT EXISTS media_coverage_enabled boolean DEFAULT true;
ALTER TABLE _passport_pages_v ADD COLUMN IF NOT EXISTS version_media_coverage_enabled boolean DEFAULT true;
DO $$ BEGIN CREATE TYPE enum_passport_pages_media_coverage_type AS ENUM ('article','video'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE enum_passport_pages_media_coverage_status AS ENUM ('draft','published'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS passport_pages_media_coverage (
_order integer NOT NULL, _parent_id integer NOT NULL REFERENCES passport_pages(id) ON DELETE CASCADE,
id varchar PRIMARY KEY, outlet varchar NOT NULL, title varchar, description varchar, published_at timestamptz,
type enum_passport_pages_media_coverage_type NOT NULL DEFAULT 'article', image_id integer REFERENCES media(id) ON DELETE SET NULL,
url varchar, status enum_passport_pages_media_coverage_status NOT NULL DEFAULT 'draft');
DO $$ BEGIN CREATE TYPE enum__passport_pages_v_version_media_coverage_type AS ENUM ('article','video'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE enum__passport_pages_v_version_media_coverage_status AS ENUM ('draft','published'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS _passport_pages_v_version_media_coverage (
_order integer NOT NULL, _parent_id integer NOT NULL REFERENCES _passport_pages_v(id) ON DELETE CASCADE,
id serial PRIMARY KEY, _uuid varchar, outlet varchar NOT NULL, title varchar, description varchar, published_at timestamptz,
type enum__passport_pages_v_version_media_coverage_type NOT NULL DEFAULT 'article', image_id integer REFERENCES media(id) ON DELETE SET NULL,
url varchar, status enum__passport_pages_v_version_media_coverage_status NOT NULL DEFAULT 'draft');
CREATE INDEX IF NOT EXISTS passport_media_parent_idx ON passport_pages_media_coverage(_parent_id,_order);
CREATE INDEX IF NOT EXISTS passport_media_version_parent_idx ON _passport_pages_v_version_media_coverage(_parent_id,_order);
INSERT INTO passport_pages_media_coverage(_order,_parent_id,id,outlet,title,description,published_at,type,url,status)
SELECT seed.ord,p.id,seed.id,seed.outlet,seed.title,seed.description,seed.date::timestamptz,seed.type::enum_passport_pages_media_coverage_type,seed.url,seed.status::enum_passport_pages_media_coverage_status
FROM passport_pages p CROSS JOIN (VALUES
(1,'passport-media-ircity','ИрСити','В Иркутске разработали паспорт путешественника','О новом способе знакомства с городом, коллекционировании дизайнерских печатей и участии местного бизнеса','2026-12-21T00:00:00Z','article','https://ircity.ru/text/gorod/2026/12/21/76846604/','published'),
(2,'passport-media-yandex','Яндекс Путешествия','Паспорт путешественника в Иркутске',NULL,NULL,'article','https://travel.yandex.ru/journal/pasport-puteshestvennika-poyavilsya-v-irkutske-marshruty-ot-mestnyh-gidov-i-unikalnye-shtampy/','published'),
(3,'passport-media-vesti','Вести Иркутск',NULL,NULL,NULL,'video',NULL,'draft')
) seed(ord,id,outlet,title,description,date,type,url,status)
WHERE p.key='project' AND NOT EXISTS (SELECT 1 FROM passport_pages_media_coverage m WHERE m._parent_id=p.id AND (m.id=seed.id OR m.url=seed.url))
ON CONFLICT DO NOTHING;
  `);
}
/** Preserve publication data and versions on rollback. */
export async function down(): Promise<void> {}
