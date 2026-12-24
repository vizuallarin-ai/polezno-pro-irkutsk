import { sql } from "drizzle-orm";
import type { MigrateUpArgs } from "@payloadcms/db-postgres";

/** An editorial correction, not a bulk relabel. Keep permalinks, authors, rights,
 * original files, prior revisions and any wording subsequently edited by hand. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE media SET
      alt = CASE WHEN alt = 'Резной деревянный архитектурный элемент в Иркутске'
        THEN 'Декоративный орнамент на фасаде в Иркутске' ELSE alt END,
      caption = CASE WHEN caption = 'Резная деталь деревянного Иркутска'
        THEN 'Деталь фасада в Иркутске' ELSE caption END
    WHERE filename = 'irkutsk-wood-carving-detail-ilya-kiselev.webp'
      AND id IN (SELECT image_id FROM photos WHERE slug = 'owner-req-city-wood-carving')
      AND (alt = 'Резной деревянный архитектурный элемент в Иркутске' OR caption = 'Резная деталь деревянного Иркутска');

    UPDATE photos SET
      title = CASE WHEN title = 'Резная деталь деревянного Иркутска'
        THEN 'Деталь фасада в Иркутске' ELSE title END,
      image_alt = CASE WHEN image_alt = 'Резной деревянный архитектурный элемент в Иркутске'
        THEN 'Декоративный орнамент на фасаде в Иркутске' ELSE image_alt END,
      description = CASE WHEN description = 'Фактурный крупный план деревянной резьбы; подходит для материалов о деревянной архитектуре.'
        THEN 'Крупный план декоративного орнамента на фасаде.' ELSE description END,
      category = CASE WHEN category = 'wooden' THEN 'details' ELSE category END
    WHERE slug = 'owner-req-city-wood-carving'
      AND image_id IN (SELECT id FROM media WHERE filename = 'irkutsk-wood-carving-detail-ilya-kiselev.webp')
      AND (title = 'Резная деталь деревянного Иркутска' OR image_alt = 'Резной деревянный архитектурный элемент в Иркутске'
           OR description = 'Фактурный крупный план деревянной резьбы; подходит для материалов о деревянной архитектуре.'
           OR category = 'wooden');
  `);
}

// Intentionally do not reintroduce a disproven caption if application code rolls back.
export async function down(): Promise<void> {}
