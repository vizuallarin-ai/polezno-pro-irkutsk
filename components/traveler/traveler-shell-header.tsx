"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Bookmark,Compass,Newspaper} from "lucide-react";
import {ProjectWordmarkText} from "@/components/visual/project-wordmark";
import styles from "./traveler.module.css";
export function TravelerShellHeader({projectName}:{projectName:string}){
 const path=usePathname();
 const current=path==="/my"?"":path.startsWith("/my/routes")||path.startsWith("/my/places")?"city":"current";
 return <><header className={styles.header}><div className={styles.headerInner}><Link href="/my" prefetch={false} className={"sh-wordmark "+styles.brand}><ProjectWordmarkText projectName={projectName}/><span className="sr-only">, на главную приложения</span></Link><span className={styles.guest} aria-label="Гостевой режим. Вход в аккаунт пока недоступен.">Гостевой режим</span></div></header>
 {path!=="/my"&&<nav className={styles.sectionNav+" "+styles.nestedNav} aria-label="Разделы Моего Иркутска">
 <Link href="/my#current" aria-current={current==="current"?"location":undefined}><Newspaper size={20} aria-hidden="true"/><span>Актуальное</span></Link>
 <Link href="/my#city" aria-current={current==="city"?"location":undefined}><Compass size={20} aria-hidden="true"/><span>Карта и места</span></Link>
 <Link href="/my#saved"><Bookmark size={20} aria-hidden="true"/><span>Сохранённое</span></Link>
 </nav>}</>;
}
