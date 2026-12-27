import {cache} from "react";
import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {ManagedText} from "@/components/cms/managed-text";
import {FreshnessCard} from "@/components/home/home-freshness";
import {getSiteSettings} from "@/lib/site-settings";
import {sectionMetadata} from "@/lib/seo-metadata";
import {getUpdatesPage} from "@/lib/home-freshness/updates-server";
import {parseUpdatesFilter,updatesHref,UPDATE_TYPES,UPDATE_TOPICS,type UpdateItem,type UpdatePage,type UpdateType,type UpdateTopic,type UpdatesFilter} from "@/lib/home-freshness/feed-policy";
import styles from "./updates.module.css";
export const dynamic="force-dynamic";
type Query=Record<string,string|string[]|undefined>;
type Props={searchParams:Promise<Query>};
const typeLabels:Record<UpdateType,string>={all:"Все",events:"Мероприятия",routes:"Маршруты",articles:"Статьи",photos:"Фотоархив",press:"СМИ",announcements:"Анонсы"};
const requestNow=cache(()=>new Date());
const defaultPage=cache(()=>getUpdatesPage(parseUpdatesFilter(),{now:requestNow()}));
const topicLabels:Record<UpdateTopic,string>={all:"Все темы",baikal:"Байкал",history:"История",passport:"Паспорт",project:"Проект",culture:"Культура",excursions:"Экскурсии"};
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
 const [query,settings]=await Promise.all([searchParams,getSiteSettings()]);
 const filtered=Object.keys(query).length>0;
 const data=settings.homeFreshnessEnabled&&!filtered?await defaultPage():null;
 return sectionMetadata("/updates",{title:"Актуальное",description:"Подтверждённые публикации, маршруты, мероприятия, анонсы и СМИ проекта.",
  robots:{index:data?.completeness==="complete"&&data.items.length>0,follow:true}});
}
function Filters({filter}:{filter:UpdatesFilter}){
 return <div className={styles.filters}>
  <nav aria-label="Тип материала"><ul>{UPDATE_TYPES.map(type=>{
   const next=parseUpdatesFilter({type,topic:filter.topic});
   return <li key={type}><Link href={updatesHref(next)} aria-current={type===filter.type?"page":undefined}>{typeLabels[type]}</Link></li>;
  })}</ul></nav>
  {filter.type==="events"&&<nav aria-label="Даты мероприятий"><ul>
   <li><Link href={updatesHref(parseUpdatesFilter({type:"events",topic:filter.topic}))} aria-current={filter.view==="upcoming"?"page":undefined}>Предстоящие</Link></li>
   <li><Link href={updatesHref(parseUpdatesFilter({type:"events",topic:filter.topic,view:"announced"}))} aria-current={filter.view==="editorial"?"page":undefined}>Анонсы мероприятий</Link></li>
  </ul></nav>}
  {filter.type==="photos"?<p className="type-body-sm">В фотоархиве подборки сгруппированы по датам публикации, а не темам.</p>:<nav aria-label="Тема материала"><ul>{UPDATE_TOPICS.map(topic=>{
   const next={...filter,topic};
   return <li key={topic}><Link href={updatesHref(next)} aria-current={topic===filter.topic?"page":undefined}>{topicLabels[topic]}</Link></li>;
  })}</ul></nav>}
  {(filter.type!=="all"||filter.topic!=="all")&&<Link className={`sh-button sh-button--secondary ${styles.reset}`} href="/updates">Сбросить фильтры</Link>}
 </div>;
}
function Cards({items,level=2}:{items:readonly UpdateItem[];level?:2|3}){
 return <ul className={styles.grid}>{items.map(item=><li key={item.key}>
  <FreshnessCard item={{...item,eventEnd:item.schedule?.end??undefined}} schedule={item.schedule} headingLevel={level}/>
 </li>)}</ul>;
}
function FeedState({page,filter,cursor}:{page:UpdatePage;filter:UpdatesFilter;cursor?:string}){
 if(page.invalidCursor)return <div className={styles.notice} role="status"><p>Эта страница обновлений больше не доступна по данной ссылке.</p><Link className="sh-button sh-button--secondary" href={updatesHref(filter)}>Вернуться к началу списка</Link></div>;
 if(page.completeness==="unavailable")return <div className={styles.notice} role="status"><p>Материалы временно недоступны. Попробуйте ещё раз.</p><Link className="sh-button sh-button--secondary" href={updatesHref(filter,cursor)}>Повторить</Link></div>;
 if(page.completeness==="partial")return <div className={styles.notice} role="status"><p>Некоторые материалы временно недоступны. Показаны только подтверждённые обновления.</p><Link className="sh-button sh-button--secondary" href={updatesHref(filter,cursor)}>Повторить</Link></div>;
 if(!page.items.length)return <div className={styles.notice} role="status"><p>{filter.view==="upcoming"?"Предстоящих мероприятий по выбранным условиям пока нет.":"По выбранным условиям пока нет подтверждённых публикаций."}</p><Link className="sh-button sh-button--secondary" href={filter.view==="upcoming"?"/events":"/updates"}>{filter.view==="upcoming"?"Открыть календарь событий":"Все обновления"}</Link></div>;
 return null;
}
export default async function UpdatesPage({searchParams}:Props){
 const [query,settings]=await Promise.all([searchParams,getSiteSettings()]);
 if(!settings.homeFreshnessEnabled)notFound();
 const filter=parseUpdatesFilter(query),cursor=typeof query.cursor==="string"?query.cursor:undefined,cursorInput=query.cursor;
 const now=requestNow();
 const showUpcoming=filter.type==="all"&&!cursorInput;
 const [page,upcoming]=await Promise.all([
  Object.keys(query).length===0?defaultPage():getUpdatesPage(filter,{cursor:cursorInput,now}),
  showUpcoming?getUpdatesPage(parseUpdatesFilter({type:"events",topic:filter.topic}),{limit:6,now}):Promise.resolve(null),
 ]);
 const shown=new Set(page.items.map(item=>item.key));
 const nearby=upcoming?.items.filter(item=>!shown.has(item.key)).slice(0,3)??[];
 return <div className={styles.page}>
  <Link className={`sh-button sh-button--secondary ${styles.back}`} href="/">Главная</Link>
  <header className={styles.header}>
   <p className="type-eyebrow">Иркутск и Байкал</p>
   <h1 id="updates-title" className="type-page-title"><ManagedText field="home_freshness_heading"/></h1>
   <p className="type-body">Новые материалы, маршруты, анонсы, события и публикации о проекте. Даты публикаций и предстоящих событий показаны отдельно.</p>
  </header>
  <Filters filter={filter}/>
  <section aria-labelledby="updates-results-title">
   <h2 id="updates-results-title" className="type-section-system">{filter.view==="upcoming"?"Ближайшие мероприятия":"Последние публикации"}</h2>
   <FeedState page={page} filter={filter} cursor={cursor}/>
   {page.items.length>0&&<Cards items={page.items} level={3}/>}
   {page.nextCursor&&<Link className={`sh-button sh-button--secondary ${styles.next}`} href={updatesHref(filter,page.nextCursor)}>Следующие материалы <span aria-hidden="true">→</span></Link>}
  </section>
  {nearby.length>0&&<section aria-labelledby="updates-upcoming-title" className={styles.upcoming}>
   <div className={styles.sectionHead}><h2 id="updates-upcoming-title" className="type-section-system">Ближайшие мероприятия</h2><Link className="sh-button sh-button--secondary" href={updatesHref(parseUpdatesFilter({type:"events",topic:filter.topic}))}>Все предстоящие мероприятия</Link></div>
   <p className="type-body-sm">По дате начала, а не дате публикации.</p>
   {upcoming?.completeness==="partial"&&<p className="type-body-sm" role="status">Часть расписания временно недоступна.</p>}
   <Cards items={nearby} level={3}/>
  </section>}
  {showUpcoming&&upcoming?.completeness==="unavailable"&&<p className="type-body-sm" role="status">Расписание мероприятий временно недоступно. <Link href="/events">Календарь событий</Link></p>}
  <nav className={styles.sources} aria-label="Другие разделы портала"><Link className="sh-button sh-button--secondary" href="/events">Календарь событий</Link><Link className="sh-button sh-button--secondary" href="/explore">Исследовать город</Link><Link className="sh-button sh-button--secondary" href="/map">Маршруты</Link><Link className="sh-button sh-button--secondary" href="/press">СМИ о нас</Link></nav>
 </div>;
}