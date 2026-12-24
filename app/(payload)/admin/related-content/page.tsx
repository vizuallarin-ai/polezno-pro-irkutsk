import Link from "next/link";
import type {Metadata} from "next";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadRelated,parseRelatedQuery,listRelatedRoots,getRelatedView,RELATED_COLLECTIONS} from "@/lib/admin/city-related-view";
import styles from "../media-rights/media-rights.module.css";
import {roleOf} from "@/payload/roles";
import relatedStyles from "./related-content.module.css";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata:Metadata={title:"Связи материалов",robots:{index:false,follow:false}};
const labels:Record<string,string>={articles:"Статьи",routes:"Маршруты",excursions:"Экскурсии",places:"Места",photos:"Фото",events:"События",products:"Сувениры",makers:"Мастера","ar-postcards":"AR-открытки",guides:"Гиды","passport-pages":"Страницы паспорта",partners:"Партнёры","passport-categories":"Категории паспорта"};
const status:Record<string,string>={"present":"Связанная запись есть в публичном поисковом каталоге","absent-in-complete-index":"Связанной записи нет в полном поисковом каталоге","unknown":"Наличие связанной записи в публичном каталоге не подтверждено"};
const nativeStatus:Record<string,string>={published:"Опубликовано в CMS",draft:"Черновик",hidden:"Скрыто",archived:"Архив",active:"Активно",inactive:"Неактивно",catalog:"Каталог"};
const scopeStates={complete:"Проверено",limited:"Частично",unavailable:"Недоступно"};
const directions={outgoing:"Исходящие",incoming:"Входящие",global:"Подборки главной"};
const meanings:Record<string,string>={"direct":"Прямая связь","legacy-direct":"Прямая связь (старое поле)","comparison":"Сравнение","taxonomy":"Категория","curation":"Подборка","edition-selection":"Выбор издания","standalone-place-selection":"Выбор места для главной"};
const link=(collection:string,id:string)=>"/admin/related-content?"+new URLSearchParams({collection,id});
export default async function RelatedContent({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams;
 const query=parseRelatedQuery(new URLSearchParams(Object.entries(params).flatMap(([k,v])=>typeof v==="string"?[[k,v]]:[])));
 let payload,operator:RegistryPrincipal|null=null;
 try{payload=await getPayloadClient();operator=(await payload.auth({headers:await headers()})).user as RegistryPrincipal|null;}catch{return <main className={styles.main}><h1>Связи недоступны</h1><p role="alert">Не удалось подключиться к CMS.</p></main>;}
 if(!operator)redirect("/admin/login");
 if(!canReadRelated(operator))return <main className={styles.main}><h1>Доступ ограничен</h1><Link href="/admin" prefetch={false}>На главную</Link></main>;
 const collection=query?.collection||"articles";
 let result:Awaited<ReturnType<typeof getRelatedView>>|null=null,list:Awaited<ReturnType<typeof listRelatedRoots>>|null=null;
 try{if(query?.id)result=await getRelatedView(payload,operator,collection,query.id);else if(query||Object.keys(params).length===0)list=await listRelatedRoots(payload,operator,collection,query?.q||"");}catch{}
 return <main className={styles.main+" "+relatedStyles.main} data-dev14><Link className={styles.action} href="/admin" prefetch={false}>На главную</Link>
 <header className={styles.header}><h1>Связи материалов</h1><p>Только сохранённые в CMS отношения. Совпадение названий, координат или изображений не считается связью. Наличие записи в поисковом каталоге не доказывает публикацию связи.</p></header>
 <form method="get" className={styles.card} style={{display:"flex",flexWrap:"wrap",alignItems:"end",gap:12}}><label>Тип материала <select style={{display:"block",minHeight:44,maxWidth:"100%"}} name="collection" defaultValue={collection}>{RELATED_COLLECTIONS.map(c=><option key={c} value={c}>{labels[c]||c}</option>)}</select></label>{" "}<label>Название или ID <input style={{display:"block",minHeight:44,maxWidth:"100%"}} name="q" defaultValue={query?.q||""} maxLength={96}/></label>{" "}<button className={styles.action} type="submit">Найти</button></form>
 {!result&&!list?<p role="alert">{!query&&Object.keys(params).length>0?"Некорректный запрос. Выберите тип записи и повторите поиск.":"Не удалось загрузить данные. Повторите проверку."}</p>:null}
 {list&&<section><h2>Выберите запись</h2>{list.state==="limited"&&<p role="status">Первые 30 записей, уточните поисковый запрос.</p>}<ul className={styles.list}>{list.records.map(r=><li key={r.ref.id}><a className={styles.action} href={link(r.ref.collection,r.ref.id)}>{r.label} (#{r.ref.id})</a></li>)}</ul>{!list.records.length&&<p>Записи не найдены.</p>}</section>}
 {result&&<section data-related-state={result.state}>
 {result.root?<><h2>{result.root.label}</h2><p>{labels[result.root.ref.collection]} #{result.root.ref.id}</p></>:<h2>{result.state==="missing"?"Запись не найдена или недоступна":"Запись не удалось проверить"}</h2>}
 {result.state==="limited"&&<p role="alert" className={styles.warning}>Часть источников недоступна или ограничена. Отсутствие связи не подтверждено.</p>}
 {result.root?.ref.collection==="places"&&<p>{result.placeSelection==="standalone-selected"?"Место в самостоятельном публичном каталоге":result.placeSelection==="edition-selected-only"?"Место выбрано только для опубликованного издания паспорта":"Публичный выбор места не подтверждён"}</p>}
 {result.root&&(["outgoing","incoming","global"] as const).filter(d=>d!=="global"||roleOf(operator)!=="editor").map(d=>{const rows=result.edges.filter(e=>e.direction===d);return <section key={d}><h3>{directions[d]}</h3>{rows.length?<ul className={styles.list}>{rows.map((e,i)=><li className={styles.card} key={i}><strong>{e.record?.label||e.other&&(labels[e.other.collection]+" #"+e.other.id)||"Настройки главной"}</strong><p>{meanings[e.meaning]} · {e.view==="latest"?"Последний черновик":e.view==="global"?"Настройки":"Текущая запись"}</p><p><code style={{overflowWrap:"anywhere"}}>{e.path}</code>{e.occurrences>1?" · повторов: "+e.occurrences:""}</p>{e.record&&<p className={relatedStyles.muted}>{nativeStatus[e.record.status]||"Статус не определён"}</p>}{e.view==="latest"&&<p className={relatedStyles.notice}>Связь в черновике не означает, что она опубликована.</p>}{e.other&&<p className={relatedStyles.muted}>{status[e.membership]}</p>}{e.record&&<a className={styles.action} href={link(e.record.ref.collection,e.record.ref.id)}>Посмотреть связи</a>}{!e.record&&e.other&&<p>Связанная запись не подтверждена</p>}</li>)}</ul>:<p>{result.state==="complete"?"Связей нет.":"В доступных данных связей нет; результат неполный."}</p>}</section>})}
 {roleOf(operator)==="editor"&&<p className={relatedStyles.muted}>Подборки главной доступны только владельцу и разработчику.</p>}
 <details className={styles.details}><summary>Проверенные источники</summary><ul className={styles.list}>{result.scopes.map((s,i)=><li key={i}>{labels[s.source]||s.source} · {s.view==="latest"?"Последний черновик":s.view==="global"?"Настройки":"Текущая запись"} · {scopeStates[s.state]}</li>)}</ul></details>
 </section>}
 </main>;
}

