import Link from "next/link";
import { FreshnessCard } from "@/components/home/home-freshness";
import type { FreshnessResult } from "@/lib/home-freshness/policy";
import styles from "./traveler.module.css";

/** The public site and guest guide use exactly the same selected cards, native
 * editorial dates and actions. This layer supplies layout and truthful states only. */
export function TravelerCurrent({ freshness }: { freshness: FreshnessResult }) {
  return (
    <section id="current" className={styles.appSection} aria-labelledby="current-heading" data-traveler-current>
      <div className={styles.appSectionHead}>
        <div>
          <h2 id="current-heading">Актуальное</h2>
          <p>События, маршруты, истории и публикации об Иркутске.</p>
        </div>
        <Link href="/my/updates" prefetch={false} className={styles.primary}>Смотреть всё</Link>
      </div>
      {freshness.state === "partial" && (
        <p className={styles.feedNotice} role="status">Часть материалов сейчас недоступна. Показываем только то, что удалось загрузить.</p>
      )}
      {freshness.state === "unavailable" && (
        <div className={styles.feedNotice} role="status">
          <p>Не удалось загрузить актуальные материалы. Попробуйте снова при наличии связи.</p>
          <form action="/my" method="get"><button type="submit" className={styles.secondary}>Попробовать снова</button></form>
        </div>
      )}
      {freshness.state === "ready" && freshness.cards.length === 0 && (
        <p className={styles.feedNotice}>Пока нет актуальных материалов. Можно открыть полный архив.</p>
      )}
      {freshness.cards.length > 0 && (
        <ul className={styles.currentGrid}>
          {freshness.cards.map(item => <li key={item.key}><FreshnessCard item={item} dataKey={item.key} siteDisclosure/></li>)}
        </ul>
      )}
    </section>
  );
}
