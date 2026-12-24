import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

/** No heuristic for colons: only the reviewed, still-unedited published copy
 * and its current published revision get new headlines. Never edit draft history. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
ALTER TABLE articles ADD COLUMN IF NOT EXISTS subtitle varchar;
ALTER TABLE _articles_v ADD COLUMN IF NOT EXISTS version_subtitle varchar;

WITH approved(slug, previous_title, headline, deck) AS (
  VALUES
    ('mauritanskii-zamok-irkutsk-muzei', 'Мавританский замок Иркутска: здание музея с именами исследователей на фасаде', 'Мавританский замок', 'Здание музея с именами исследователей на фасаде'),
    ('derevyannyi-irkutsk-nalichniki', 'Деревянный Иркутск: как читать наличники и фасады', 'Деревянный Иркутск', 'Как читать наличники и фасады'),
    ('ulitsa-karla-marksa-istoriya', 'Улица Карла Маркса: как крепостная линия стала главной улицей Иркутска', 'Улица Карла Маркса', 'Как крепостная линия стала главной улицей Иркутска')
), corrected AS (
  UPDATE articles AS a
  SET title = m.headline, subtitle = m.deck, seo_title = COALESCE(NULLIF(a.seo_title, ''), a.title)
  FROM approved AS m
  WHERE a.slug = m.slug AND a.title = m.previous_title AND a.subtitle IS NULL
    AND a.status = 'published' AND a._status = 'published'
  RETURNING a.id, m.slug, m.previous_title, m.headline, m.deck
)
UPDATE _articles_v AS v
SET version_title = c.headline, version_subtitle = c.deck,
    version_seo_title = COALESCE(NULLIF(v.version_seo_title, ''), v.version_title)
FROM corrected AS c
WHERE v.parent_id = c.id AND v.latest IS TRUE AND v.version_slug = c.slug
  AND v.version_title = c.previous_title AND v.version_subtitle IS NULL
  AND v.version_status = 'published' AND v.version__status = 'published';
`);
}

/** Additive schema is compatible with older clients. Keep any subsequently
 * authored subtitles, including those in historical revisions, on rollback. */
export async function down(): Promise<void> {}
