"use client";
import Link from "next/link";
import styles from "@/components/traveler/traveler-directory.module.css";
export default function TravelerError({reset}:{reset:()=>void}){
 return <main className={styles.page}><h1 className="type-page-title">Не удалось загрузить раздел</h1><p className="type-body mt-4">Попробуйте ещё раз. Ваше сохранённое остаётся на устройстве.</p><div className={styles.actions+" mt-5"}><button type="button" className="sh-button sh-button--primary" onClick={reset}>Повторить</button><Link className="sh-button sh-button--secondary" href="/my">Мой Иркутск</Link></div></main>;
}
