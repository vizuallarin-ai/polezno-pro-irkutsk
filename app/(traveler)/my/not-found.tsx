import Link from "next/link";
import styles from "@/components/traveler/traveler-directory.module.css";
export default function TravelerNotFound(){
 return <main className={styles.page}><h1 className="type-page-title">Материал не найден</h1><p className="type-body mt-4">Возможно, он больше не опубликован. Вы можете продолжить прогулку в приложении.</p><div className={styles.actions+" mt-5"}><Link className="sh-button sh-button--primary" href="/my">Мой Иркутск</Link><Link className="sh-button sh-button--secondary" href="/my#saved">Мои сохранённые</Link><Link className="sh-button sh-button--secondary" href="/my#city">Карта и места</Link></div></main>;
}
