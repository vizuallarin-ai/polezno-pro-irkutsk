import Link from "next/link";
import type {Metadata} from "next";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadPassportReadiness,parsePassportQuery,getPassportReadiness,type PassportQuery} from "@/lib/admin/passport-readiness";
import styles from "../media-rights/media-rights.module.css";
import layout from "../related-content/related-content.module.css";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata:Metadata={title:"Готовность паспорта и точек",robots:{index:false,follow:false}};
const nativeStatus:Record<string,string>={published:"Опубликовано в CMS",draft:"Черновик",hidden:"Скрыто в CMS",archived:"Архив"};
const coord:Record<string,string>={"valid-range":"Обе координаты в допустимом диапазоне",missing:"Координаты отсутствуют",partial:"Заполнена только одна координата",invalid:"Недопустимое значение","zero-pair":"Пара 0,0 требует проверки"};
const editions:Record<string,string>={both:"Обе версии",adult:"Взрослая версия",child:"Детская версия",none:"Версии не выбраны"};
const category:Record<string,string>={published:"Категория опубликована в CMS","not-published":"Категория не опубликована",missing:"Категория не выбрана",unresolved:"Категория не найдена или недоступна",unknown:"Категорию не удалось проверить"};
const media:Record<string,string>={missing:"Файл не выбран",unresolved:"Файл не найден или недоступен",private:"Закрытый файл","public-reference":"Публичная ссылка на файл присутствует","public-no-url":"Публичный файл без ссылки",unknown:"Файл не удалось проверить"};
const linkFmt:Record<string,string>={missing:"не указана",https:"HTTPS-формат",relative:"Относительная ссылка",http:"HTTP-формат, требует проверки",other:"Иной/некорректный формат"};
const facts:Record<string,string>={"not-recorded":"Проверка факта не записана",unverified:"Не подтверждено",verified:"Подтверждён текущий факт",outdated:"Требуется повторная проверка",disputed:"Оспаривается",unavailable:"Проверку не удалось прочитать"};
const states:Record<string,string>={complete:"Прочитано",limited:"Прочитано частично",unavailable:"Недоступно"};
const dateFmt=new Intl.DateTimeFormat("ru-RU",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Irkutsk"});
const href=(query:PassportQuery,page:number)=>"/admin/passport-readiness?"+new URLSearchParams({page:String(page),...(query.id?{id:String(query.id)}:{})});
export default async function PassportReadinessPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams,query=parsePassportQuery(new URLSearchParams(Object.entries(params).flatMap(([k,v])=>typeof v==="string"?[[k,v]]:[])));
 let payload,operator:RegistryPrincipal|null=null;
 try{payload=await getPayloadClient();operator=(await payload.auth({headers:await headers()})).user as RegistryPrincipal|null;}catch{return <main className={styles.main}><h1>Проверка недоступна</h1><p role="alert">Не удалось подключиться к CMS.</p></main>;}
 if(!operator)redirect("/admin/login");
 if(!canReadPassportReadiness(operator))return <main className={styles.main}><h1>Доступ ограничен</h1><Link href="/admin" prefetch={false}>На главную</Link></main>;
 let report:Awaited<ReturnType<typeof getPassportReadiness>>|null=null;
 try{if(query)report=await getPassportReadiness(payload,operator,query);}catch{}
 return <main className={styles.main+" "+layout.main} data-dev17-18>
 <Link className={styles.action} href="/admin" prefetch={false}>На главную</Link>
 <header className={styles.header}><h1>Готовность паспорта и точек</h1><p>Проверяем существующие карточки, поля и записанные проверки отдельных фактов. Статус публикации не означает согласие партнёра, реальное получение печати или временную паузу. Наличие правил, ссылки или фото не подтверждает наличие паспорта, цену, право на изображение или доступность точки.</p></header>
 {!query?<p role="alert">Некорректный запрос.</p>:!report||report.state==="unavailable"?<section className={styles.warning} data-passport-state="unavailable" role="alert"><h2>Проверка недоступна</h2><p>Не удалось прочитать источники. Итоги неизвестны.</p></section>:<section data-passport-state={report.state}>
 <p>Проверка от {dateFmt.format(new Date(report.generatedAt))}, время Иркутска.</p>
 {report.state==="limited"&&<p role="status" className={styles.warning}>Некоторые источники или страницы прочитаны не полностью. Это не готовность к публикации.</p>}
 <nav aria-label="Разделы проверки" className={styles.filters}><a href="#editions">Издания</a><a href="#stamp-points">Точки печатей</a><Link href="/admin/curated-readiness" prefetch={false}>Выбранные материалы</Link><Link href="/admin/media-rights" prefetch={false}>Права на фото</Link></nav>
 <section id="editions"><h2>Издания паспорта</h2><p>{report.completePublishedSet===true?"Все три обязательных раздела имеют опубликованный статус в CMS.":report.completePublishedSet===false?"Не все три обязательных раздела опубликованы в CMS.":"Полный опубликованный набор не удалось проверить."}</p>
 {report.editionState==="unavailable"&&<p role="alert">Издания недоступны.</p>}
 {report.editions.map(e=><article key={e.key} className={styles.card} style={{marginBottom:12}} data-passport-edition={e.key}><h3>{e.label}</h3>
 {e.id===null?<p>{e.state==="complete"?"Раздел отсутствует или недоступен.":"Раздел не удалось проверить."}</p>:<>
 <p>{nativeStatus[e.status||""]||"Статус не определён"}</p>
 {e.completeness&&<ul className={styles.list}><li>Заголовок: {e.completeness.titleRecorded?"записан":"не записан"}</li><li>Краткое описание: {e.completeness.summaryRecorded?"записано":"не записано"}</li><li>Описание: {e.completeness.descriptionRecorded?"записано":"не записано"}</li><li>Правила: {e.completeness.rulesRecorded?"записаны":"не записаны"}</li><li>Как приобрести: {e.completeness.purchaseTextRecorded?"текст записан":"текст не записан"}</li><li>Ссылка для связи: {linkFmt[e.completeness.purchaseLinkFormat]} (без проверки перехода)</li><li>Изображение: {media[e.heroMedia]}. Права проверяются отдельно.</li></ul>}
 {e.media&&<details className={styles.details}><summary>СМИ о нас</summary><p>{e.media.enabled?"Раздел включён":"Раздел отключён"}; прочитано: {e.media.checked}{e.media.limited?" (частично)":""}; со статусом публикации: {e.media.published}; проходят действующее условие формата: {e.media.eligible}; доступны по этому условию при текущем переключателе: {e.media.visibleByExistingGate}. Реальная доступность ссылки и права не проверены.</p></details>}
 {e.editHref&&<Link className={styles.action} href={e.editHref} prefetch={false}>Открыть исходное издание</Link>}
 </>}
 </article>)}
 </section>
 <section id="stamp-points"><h2>Точки печатей</h2>
 <form method="get" className={styles.card} style={{display:"flex",alignItems:"end",flexWrap:"wrap",gap:12}}><label>Точный ID (необязательно)<input style={{display:"block",minHeight:44,maxWidth:"100%"}} name="id" inputMode="numeric" defaultValue={query.id||""}/></label><button className={styles.action} type="submit">Проверить</button></form>
 {report.pointState==="unavailable"?<p role="alert">Точки недоступны. Количество неизвестно.</p>:<p>Точек на странице: {report.points.length}. Всего по запросу: {report.total}.</p>}
 <p>Для прочитанных записей: журнал фактов {states[report.factState].toLowerCase()}, категории {states[report.categoryState].toLowerCase()}, ссылки на файлы {states[report.mediaState].toLowerCase()}.</p>
 {report.points.map(p=><article className={styles.card} key={p.id} data-stamp-point={p.id} style={{marginBottom:12}}><h3>{p.label}</h3><p>#{p.id} · {nativeStatus[p.status]||"Статус не определён"}</p>
 <p>{editions[p.selection.edition]}; {category[p.category]}; {coord[p.selection.coordinates]}.</p>
 <p>Фото печати: {media[p.stampMedia]}. Права не оцениваются здесь; <Link href="/admin/media-rights" prefetch={false}>проверить права на фото</Link>.</p>
 <p>Ссылка для контакта: {linkFmt[p.selection.linkFormat]} (без проверки перехода).</p>
 <p className={layout.muted}>Отдельные факты: {Object.entries({verified:"подтверждено",outdated:"на повторную проверку",unverified:"не подтверждено",disputed:"оспаривается","not-recorded":"без записи",unavailable:"недоступно"}).flatMap(([state,label])=>{const n=p.facts.filter(f=>f.state===state).length;return n?[label+": "+n]:[];}).join(" · ")}</p>
 <details className={styles.details}><summary>Поля и отдельные факты ({p.facts.length})</summary>
 <ul className={styles.list}>{p.facts.map(f=><li className={styles.use} key={f.key}><div><strong>{f.label}</strong><p>{f.recorded?"Значение записано":"Значение не записано"} · {facts[f.state]}</p>{f.claimCurrent===false&&<p>Текущая версия не совпадает с проверенной.</p>}<p>Дата проверки: {f.state==="unavailable"?"не проверена":f.checkedDate||"не записана"}; следующая: {f.state==="unavailable"?"не проверена":f.nextReviewDate||"не записана"}.</p></div><Link className={styles.action} href={f.href} prefetch={false}>Открыть факт</Link></li>)}</ul>
 </details>
 {p.editHref&&<Link className={styles.action} href={p.editHref} prefetch={false}>Открыть исходную точку</Link>}
 </article>)}
 {report.pointState!=="unavailable"&&!report.points.length&&<p>Точки не найдены в прочитанной выборке.</p>}
 <nav className={styles.pagination} aria-label="Страницы точек">{query.page>1&&<Link className={styles.action} href={href(query,query.page-1)+"#stamp-points"} prefetch={false}>Назад</Link>}{report.hasNext&&<Link className={styles.action} href={href(query,query.page+1)+"#stamp-points"} prefetch={false}>Дальше</Link>}</nav>
 </section>
 </section>}
 </main>;
}

