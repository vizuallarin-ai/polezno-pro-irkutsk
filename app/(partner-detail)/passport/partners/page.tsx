import type { Metadata } from "next";
import Link from "next/link";
import { PassportPartnerCard } from "@/components/passport/passport-partner-card";
import styles from "@/components/passport/passport-partner.module.css";
import { getPublishedPassportData } from "@/lib/passport-public-data";
import { partnerCatalogFilter } from "@/lib/partner-public-projection";
import { passportDirectoryHref, passportPartnerPage } from "@/lib/passport-partner-presentation";
import { formatPublicTextFields } from "@/lib/typography/russian";
import { sectionMetadata } from "@/lib/seo-metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = sectionMetadata("/passport/partners", {title:"Партнёры паспорта путешественника",description:"Где поставить печать в Иркутске: партнёры проекта и условия получения."});
type Params = Record<string,string|string[]|undefined>;
const scalar = (value: Params[string]) => typeof value === "string" ? value : "";
export default async function PartnerDirectory({searchParams}: {searchParams:Promise<Params>}) {
 const [source,params]=await Promise.all([getPublishedPassportData(),searchParams]);
 if(!source) return <div className="pt-24 sh-template"><section className={styles.directoryPage}><h1 className="type-section-title">Партнёры паспорта</h1><p role="status">Каталог временно недоступен. Попробуйте позже.</p><Link className="sh-button sh-button--secondary self-start" href="/passport">К паспорту</Link></section></div>;
 const {partners,categories}=formatPublicTextFields(source);
 const query=scalar(params.q).trim().slice(0,96);
 const selectedCategory=scalar(params.category);
 const category=categories.some(c=>c.id===selectedCategory)?selectedCategory:"all";
 const selectedVersion=scalar(params.version);
 const version=selectedVersion==="adult"||selectedVersion==="child"?selectedVersion:"all";
 const requestedPage=/^[1-9]\d{0,8}$/.test(scalar(params.page))?Number(scalar(params.page)):1;
 const results=partners.filter(p=>partnerCatalogFilter(p,version,category,query));
 const {page,pages,start,end}=passportPartnerPage(results.length,requestedPage);
 const pageHref=(page:number)=>passportDirectoryHref({query,category,version,page});
 return <div className="pt-24 sh-template" data-sh-template="passport">
  <section className={styles.directoryPage}>
   <Link href="/passport#partners" className="sh-button sh-button--secondary self-start justify-self-start">К паспорту</Link>
   <h1 className="type-section-title">Где поставить печать</h1>
   <p className="type-body text-muted-foreground">Партнёры паспорта путешественника, их печати и условия получения.</p>
   <form action="/passport/partners" method="get" className={styles.directoryFilters}>
    <label>Поиск<input type="search" name="q" defaultValue={query} maxLength={96} placeholder="Название или адрес" /></label>
    <label>Категория<select name="category" defaultValue={category}><option value="all">Все категории</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label>Версия паспорта<select name="version" defaultValue={version}><option value="all">Все версии</option><option value="adult">Взрослый</option><option value="child">Детский</option></select></label>
    <button className="sh-button sh-button--primary" type="submit">Найти</button>
   </form>
   <div className={styles.directoryActions}><p role="status">Найдено: {results.length}</p>{(query||category!=="all"||version!=="all")&&<Link className="sh-button sh-button--secondary" href="/passport/partners">Сбросить фильтры</Link>}</div>
   {results.length?<div className={styles.directoryGrid}>{results.slice(start,end).map(p=><PassportPartnerCard partner={p} preview={false} headingLevel={2} key={p.id}/>)}</div>:<p>По выбранным параметрам партнёры не найдены.{version!=="all"&&" Версии паспорта у некоторых партнёров ещё уточняются."}</p>}
   {pages>1&&<nav aria-label="Страницы каталога" className={styles.directoryActions}>{page>1&&<Link className="sh-button sh-button--secondary" href={pageHref(page-1)}>Назад</Link>}<span>Страница {page} из {pages}</span>{page<pages&&<Link className="sh-button sh-button--secondary" href={pageHref(page+1)}>Далее</Link>}</nav>}
  </section>
 </div>;
}
