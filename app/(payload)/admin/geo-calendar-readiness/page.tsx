import Link from "next/link";
import type {Metadata} from "next";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadGeo,getGeoCalendarReadiness,parseGeoQuery,GEO_COLLECTIONS,type GeoQuery} from "@/lib/admin/geo-calendar-readiness";
import type {RouteReadiness,CalendarReadiness,CoordinateState} from "@/lib/admin/geo-calendar-model";
import styles from "../media-rights/media-rights.module.css";
import layout from "../related-content/related-content.module.css";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata:Metadata={title:"Геоданные и календарь",robots:{index:false,follow:false}};
const types={places:"Места",partners:"Точки паспорта",routes:"Маршруты",events:"События"};
const pointLabels:Record<CoordinateState,string>={"valid-range":"Обе координаты в допустимом диапазоне",missing:"Координаты отсутствуют",partial:"Заполнена только одна координата",invalid:"Недопустимое значение", "zero-pair":"Пара 0,0 требует проверки"};
const statusLabels:Record<string,string>={published:"Опубликовано в CMS",draft:"Черновик",hidden:"Скрыто",archived:"Архив",catalog:"Каталог"};
const geometrySource:Record<string,string>={manual:"Ручная линия",yandex_api:"Маршрут поставщика",fallback:"Резервная геометрия",none:"Нет линии",unknown:"Не определено"};
const geometryStatus:Record<string,string>={draft:"Черновик",active:"Активно",needs_review:"Требует проверки",error:"Ошибка",archived:"Архив",unknown:"Не определено"};
const geometryShape:Record<string,string>={missing:"Нет линии",invalid:"Некорректная форма","normalized-with-loss":"Нормализация изменила исходную геометрию","valid-shape":"Допустимая форма линии","hidden-line":"Линия отключена в CMS",unknown:"Не проверено"};
const fingerprint:Record<string,string>={matches:"Совпадает с текущими точками",changed:"Точки изменились",missing:"Контрольная версия отсутствует",unknown:"Не удалось проверить"};
const metricStatus:Record<string,string>={absent:"Нет данных",partial:"Заполнено частично","valid-numbers":"Положительные числа, не подтверждение на местности",invalid:"Недопустимые или противоречивые числа"};
const interval:Record<string,string>={valid:"Допустимый интервал","no-end":"Окончание не указано","missing-start":"Начало не указано","invalid-start":"Недопустимое начало","invalid-end":"Недопустимое окончание",reversed:"Окончание раньше начала"};
const timeState:Record<string,string>={upcoming:"Начало ещё не наступило",ongoing:"Сейчас внутри указанного интервала",elapsed:"Указанный интервал завершился","start-passed-no-end":"Начало прошло, время окончания неизвестно","civil-day-current":"Текущий день события, время не указано",unknown:"Не определено"};
const pastFlag:Record<string,string>={"matches-legacy-derived":"Совпадает с расчётом на момент проверки",stale:"Сохранённый признак расходится с текущим расчётом",unknown:"Сравнение не подтверждено"};
const dateFmt=new Intl.DateTimeFormat("ru-RU",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Irkutsk"});
function RouteCheck({r}:{r:RouteReadiness}){return <div><h3>Точки маршрута</h3><p>Проверено: {r.scanned}{r.limited?" (часть списка)":""}; скрыто в CMS: {r.hidden}.</p>
 <ul className={styles.list}>{Object.entries(r.pointStates).map(([k,n])=><li key={k}>{pointLabels[k as CoordinateState]}: {n} (видимых: {r.visiblePointStates[k as CoordinateState]})</li>)}</ul>
 <p>Проверка видимых точек нативным валидатором: {r.nativeValid===null?"не выполнена":r.nativeValid+" допустимых, "+r.nativeInvalid+" недопустимых"}.</p>
 <h3>Геометрия</h3><dl><div><dt>Настроенный источник</dt><dd>{geometrySource[r.configuredSource]}</dd></div><div><dt>Выбранная по текущим правилам линия</dt><dd>{geometrySource[r.resolvedSource]}</dd></div><div><dt>Состояние CMS</dt><dd>{geometryStatus[r.geometryStatus]}</dd></div><div><dt>{r.geometryShapeBasis==="configured"?"Форма настроенной линии":r.geometryShapeBasis==="resolved"?"Форма выбранной линии":"Форма линии"}</dt><dd>{geometryShape[r.geometryShape]}</dd></div><div><dt>Контрольная версия точек</dt><dd>{fingerprint[r.fingerprint]}</dd></div><div><dt>Дистанция и время (сохранённые числа)</dt><dd>{metricStatus[r.storedMetrics]}</dd></div><div><dt>Дата проверки линии</dt><dd>{r.reviewDateRecorded?"Записана в CMS, поле не является независимым подтверждением":"Не записана"}</dd></div></dl>
 </div>;}
function EventCheck({r}:{r:CalendarReadiness}){return <dl><div><dt>Интервал</dt><dd>{interval[r.interval]}</dd></div><div><dt>Состояние на момент проверки (Иркутск)</dt><dd>{timeState[r.timeState]}</dd></div><div><dt>Начало (местное время)</dt><dd>{r.startDay||"Не определено"}{r.startDay?" · "+(r.startLocalTime||"время не указано"):""}</dd></div><div><dt>Окончание (местное время)</dt><dd>{r.endDay||"Не определено"}{r.endDay?" · "+(r.endLocalTime||"время не указано"):""}</dd></div><div><dt>Сохранённый признак прошедшего события</dt><dd>{pastFlag[r.pastFlag]}<br/>Сохранено: {r.storedIsPast===null?"не определено":r.storedIsPast?"да":"нет"}; по времени: {r.derivedIsPast===null?"не определено":r.derivedIsPast?"да":"нет"}.</dd></div></dl>;}
const href=(query:GeoQuery,page:number)=>"/admin/geo-calendar-readiness?"+new URLSearchParams({collection:query.collection,page:String(page),...(query.id?{id:String(query.id)}:{})});
export default async function GeoCalendarReadinessPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams,query=parseGeoQuery(new URLSearchParams(Object.entries(params).flatMap(([k,v])=>typeof v==="string"?[[k,v]]:[])));
 let payload,operator:RegistryPrincipal|null=null;
 try{payload=await getPayloadClient();operator=(await payload.auth({headers:await headers()})).user as RegistryPrincipal|null;}catch{return <main className={styles.main}><h1>Проверка недоступна</h1><p role="alert">Не удалось подключиться к CMS.</p></main>;}
 if(!operator)redirect("/admin/login");
 if(!canReadGeo(operator))return <main className={styles.main}><h1>Доступ ограничен</h1><Link href="/admin" prefetch={false}>На главную</Link></main>;
 let report:Awaited<ReturnType<typeof getGeoCalendarReadiness>>|null=null;
 try{if(query)report=await getGeoCalendarReadiness(payload,operator,query);}catch{}
 return <main className={styles.main+" "+layout.main} data-dev16>
 <Link className={styles.action} href="/admin" prefetch={false}>На главную</Link>
 <header className={styles.header}><h1>Геоданные и календарь</h1><p>Проверка заполнения координат, формы маршрута и времени событий. Допустимые значения не подтверждают местоположение, безопасность, доступность или точность времени; это не проверка факта на местности.</p></header>
 <form method="get" className={styles.card} style={{display:"flex",flexWrap:"wrap",alignItems:"end",gap:12}}><label>Тип записи <select style={{display:"block",minHeight:44,maxWidth:"100%"}} name="collection" defaultValue={query?.collection||"places"}>{GEO_COLLECTIONS.map(c=><option key={c} value={c}>{types[c]}</option>)}</select></label><label>Точный ID (необязательно)<input style={{display:"block",minHeight:44,maxWidth:"100%"}} name="id" inputMode="numeric" defaultValue={query?.id||""}/></label><button type="submit" className={styles.action}>Проверить</button></form>
 {!query?<p role="alert">Некорректный запрос. Выберите тип записи и допустимый ID.</p>:!report||report.state==="unavailable"?<section className={styles.warning} data-geo-state="unavailable" role="alert"><h2>Проверка недоступна</h2><p>Не удалось прочитать данные. Количество записей и состояние неизвестны.</p></section>:<section data-geo-state={report.state}>
 <h2>{types[report.collection]}</h2><p>Проверка от {dateFmt.format(new Date(report.generatedAt))}, время Иркутска.</p>
 {report.state==="limited"&&<p role="status" className={styles.warning}>Показана часть данных. Перейдите к следующей странице, если она доступна; непроверенное не считается корректным.</p>}
 <p>Записей на этой странице: {report.items.length}. Всего по запросу: {report.total}.</p>
 {!report.items.length&&<p>{report.state==="complete"?"Записи не найдены.":"Нет доступных строк; выборка неполная."}</p>}
 <div className={styles.cards}>{report.items.map(item=><article className={styles.card} key={item.id} data-geo-record={item.id}><h2>{item.label}</h2><p>#{item.id} · {statusLabels[item.status]||"Статус не определён"}</p>
 {item.coordinates&&<p>{pointLabels[item.coordinates]}</p>}{item.route&&<RouteCheck r={item.route}/>}
 {item.calendar&&<EventCheck r={item.calendar}/>}
 {item.editHref&&<Link className={styles.action} href={item.editHref} prefetch={false}>Открыть исходную запись</Link>}
 </article>)}</div>
 <nav className={styles.pagination} aria-label="Страницы проверки">{query.page>1&&<Link className={styles.action} href={href(query,query.page-1)} prefetch={false}>Назад</Link>}{report.hasNext&&<Link className={styles.action} href={href(query,query.page+1)} prefetch={false}>Дальше</Link>}</nav>
 </section>}
 </main>;
}

