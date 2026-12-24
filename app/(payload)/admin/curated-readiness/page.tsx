import Link from "next/link";
import type {Metadata} from "next";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadCurated,getCuratedReadiness} from "@/lib/admin/curated-readiness";
import styles from "../media-rights/media-rights.module.css";
import layout from "../related-content/related-content.module.css";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata:Metadata={title:"Готовность подборок",robots:{index:false,follow:false}};
const labels:Record<string,string>={articles:"Статьи",routes:"Маршруты",excursions:"Экскурсии",places:"Места",photos:"Фото","passport-pages":"Страницы паспорта"};
const states:Record<string,string>={"catalog-present":"Связанная запись в публичном поисковом каталоге","edition-only":"Выбрано в опубликованном издании, отдельной записи в поисковом каталоге нет","not-in-catalog":"Запись не найдена в полном публичном поисковом каталоге","unresolved":"Не удалось найти или открыть связанную запись","unknown":"Публичное состояние не подтверждено"};
const nativeStatuses:Record<string,string>={published:"Опубликовано в CMS",draft:"Черновик",hidden:"Скрыто",archived:"Архив",catalog:"Каталог"};
export default async function CuratedReadinessPage(){
 let payload,operator:RegistryPrincipal|null=null;
 try{payload=await getPayloadClient();operator=(await payload.auth({headers:await headers()})).user as RegistryPrincipal|null;}catch{return <main className={styles.main}><h1>Проверка подборок недоступна</h1><p role="alert">Не удалось подключиться к CMS.</p></main>;}
 if(!operator)redirect("/admin/login");
 if(!canReadCurated(operator))return <main className={styles.main}><h1>Доступ ограничен</h1><Link href="/admin" prefetch={false}>На главную</Link></main>;
 let report:Awaited<ReturnType<typeof getCuratedReadiness>>|null=null;
 try{report=await getCuratedReadiness(payload,operator);}catch{}
 const attention=report?.groups.filter(g=>g.scope!=="complete"||(g.source==="passport"&&!g.recordId)||g.selectors.some(s=>s.state!=="complete"||s.items.some(i=>!["catalog-present","edition-only"].includes(i.state))))||[];
 return <main className={styles.main+" "+layout.main} data-dev15>
 <Link className={styles.action} href="/admin" prefetch={false}>На главную</Link>
 <header className={styles.header}><h1>Готовность подборок</h1><p>Проверка существующего выбора на главной и в паспорте. Это не новый каталог, не подтверждение актуальности часов, цены, доступности или права на публикацию. Проверки фактов выполняются в редакционной очереди.</p></header>
 {!report||report.state==="unavailable"?<section className={styles.warning} role="alert" data-curation-state="unavailable"><h2>Проверка недоступна</h2><p>Не удалось прочитать источники. Отсутствие записей не означает, что подборки пусты.</p></section>:<section data-curation-state={report.state}>
 {report.state==="limited"&&<p role="alert" className={styles.warning}>Некоторые источники не удалось проверить полностью. Показываем доступные данные, а не полный итог.</p>}
 {report.homeScope==="not-permitted"&&<p className={layout.muted}>Подборки главной доступны только владельцу и разработчику.</p>}
 {attention.length>0&&<nav aria-label="Подборки для проверки" className={styles.card}><h2>Подборки для проверки</h2><p>Проверьте неподтверждённые или недоступные связи в этих группах.</p><div className={styles.filters}>{attention.map(g=><a key={g.key} href={"#"+g.key}>{g.label}</a>)}</div></nav>}
 {report.groups.map(g=><article id={g.key} key={g.key} className={styles.card} style={{marginBottom:16}} data-curation-group={g.key}><h2>{g.label}</h2><p>{g.source==="home"?"Главная":"Паспорт"}{g.nativeStatus?" · "+(nativeStatuses[g.nativeStatus]||"Статус не определён"):""}</p>
 {g.source==="passport"&&g.scope==="complete"&&!g.recordId?<p role="status">Страница издания отсутствует или недоступна.</p>:null}
 {g.scope!=="complete"&&<p className={styles.warning}>Источник {g.scope==="unavailable"?"недоступен":"прочитан частично"}.</p>}
 {g.editHref&&<Link className={styles.action} href={g.editHref} prefetch={false}>Открыть исходные настройки</Link>}
 {g.selectors.map(s=><details key={s.path} className={styles.details} open={s.items.some(i=>i.state!=="catalog-present")||s.state!=="complete"}><summary>{labels[s.target]||s.target} · {s.state==="complete"?"Связей":"Доступно"}: {s.items.length}</summary>
 {s.state!=="complete"&&<p role="status">Порядок или состав выбранного списка не удалось проверить полностью.</p>}
 {s.malformedCount>0&&<p>Некорректных ссылок: {s.malformedCount}</p>}
 {s.items.length?<ol>{s.items.map(item=><li key={item.ref.id} style={{margin:"12px 0"}}><strong>{item.record?.label||labels[item.ref.collection]+" #"+item.ref.id}</strong>{item.record&&<p className={layout.muted}>{nativeStatuses[item.record.status]||"Статус не определён"}</p>}<p>{states[item.state]}{item.occurrences>1?" · повторов: "+item.occurrences:""}</p>{item.record&&<Link className={styles.action} prefetch={false} href={"/admin/related-content?"+new URLSearchParams({collection:item.ref.collection,id:item.ref.id})}>Проверить связи</Link>}</li>)}</ol>:<p>{s.state==="complete"?"Ничего не выбрано в этом поле.":"Нет доступных ссылок; состав не подтверждён."}</p>}
 </details>)}
 </article>)}
 </section>}
 </main>;
}

