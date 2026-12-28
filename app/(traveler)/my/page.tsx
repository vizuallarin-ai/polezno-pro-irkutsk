import type { Metadata } from "next";
import Link from "next/link";
import { MapPinned, Route, ArrowRight } from "lucide-react";
import { TravelerSections } from "@/components/traveler/traveler-sections";
import { GuestSaved } from "@/components/traveler/guest-saved";
import { TravelerCurrent } from "@/components/traveler/traveler-current";
import { TravelerInstall } from "@/components/traveler/traveler-install";
import { getHomeFreshness } from "@/lib/home-freshness/server";
import styles from "@/components/traveler/traveler.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Мой Иркутск | Полезно про Иркутск",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function GuestTravelerPage() {
  const freshness = await getHomeFreshness();
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#current">К актуальному</a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" prefetch={false} className={styles.brand}>Полезно про Иркутск</Link>
          <span className={styles.guest}>Гостевой режим</span>
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.intro}>
          <span className={styles.kicker}>Личный путеводитель</span>
          <h1 className={styles.title}>Мой Иркутск</h1>
          <p className={styles.lead}>Что происходит в городе, куда пойти и что сохранить для своей прогулки.</p>
        </div>
        <TravelerInstall/>
        <TravelerSections current={<TravelerCurrent freshness={freshness}/>} saved={<GuestSaved/>} city={
        <section id="city" className={styles.appSection} aria-labelledby="city-heading">
          <div className={styles.appSectionHead}>
            <div>
              <h2 id="city-heading">Карта и места</h2>
              <p>Выберите место или самостоятельный маршрут в существующем путеводителе.</p>
            </div>
          </div>
          <div className={styles.cityGrid}>
            <Link prefetch={false} className={styles.cityEntry} href="/discover/guest#places">
              <MapPinned aria-hidden="true" size={28}/>
              <div><h3>Места Иркутска</h3><p>Достопримечательности и истории города</p></div>
              <ArrowRight aria-hidden="true" size={20}/>
            </Link>
            <Link prefetch={false} className={styles.cityEntry} href="/map?filter=self-guided">
              <Route aria-hidden="true" size={28}/>
              <div><h3>Самостоятельные маршруты</h3><p>Открывайте город в своём темпе</p></div>
              <ArrowRight aria-hidden="true" size={20}/>
            </Link>
          </div>
        </section>
        }/>
        <Link href="/" prefetch={false} className={styles.back}>← На главную</Link>
      </main>
    </div>
  );
}
