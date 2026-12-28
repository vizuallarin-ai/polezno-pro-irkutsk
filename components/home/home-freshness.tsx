import {ExploreMaterialCard} from "@/components/explore/explore-material-card";
import {safeFeedArticle} from "@/lib/article-card-presentation";
import { ManagedText } from "@/components/cms/managed-text";
import { formatEventCivilRange, calendarDateLabel, irkutskDay, parseEventInstant } from "@/lib/events/calendar";

import { formatEventPrice } from "@/lib/events/editorial";
import {travelerHref} from "@/lib/traveler/guest";
import {isValidSlug} from "@/lib/slug";
import type { FreshCard } from "@/lib/home-freshness/policy";
import type { UpdateItem } from "@/lib/home-freshness/feed-policy";
import { formatRussianText } from "@/lib/typography/russian";
import { FreshnessTrack } from "./freshness-track";
import { EditorialCard, EditorialCardAction } from "@/components/visual/editorial-card";
import { EventCardActions } from "@/components/events/event-card-actions";
import {PhotoCredit} from "@/components/visual/photo-credit";
import styles from "./home-freshness.module.css";
const labels={event:"Мероприятие",article:"Материал",route:"Маршрут",press:"СМИ о нас","photo-day":"Фотоархив"} as const;
const action={event:"Подробнее",article:"Читать",route:"Смотреть маршрут",press:"Читать о публикации","photo-day":"Смотреть фотографии"} as const;
const actionLabel=(item:FreshCard)=>item.kind==="photo-day"?`${action[item.kind]} за ${calendarDateLabel(item.date)}`:action[item.kind]+": "+item.title;
const civilTime=new Intl.DateTimeFormat("ru-RU",{timeZone:"Asia/Irkutsk",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function formatUpdateSchedule(startDate:string,endDate?:string|null){
 const range=formatEventCivilRange(startDate,endDate),start=parseEventInstant(startDate),end=parseEventInstant(endDate);
 if(!start||start.dateOnly)return range;
 const first=civilTime.format(start.ms);
 if(!end||end.dateOnly||end.ms<=start.ms)return range+" · "+first;
 if(irkutskDay(start.ms)===irkutskDay(end.ms))return range+" · "+first+"–"+civilTime.format(end.ms);
 return range+" · начало "+first+", окончание "+calendarDateLabel(irkutskDay(end.ms),true)+", "+civilTime.format(end.ms);
}
function EditorialDate({date,announcement=false,plainPublished=false}:{date?:string;announcement?:boolean;plainPublished?:boolean}){
 const instant=parseEventInstant(date);
 if(!instant)return null;
 return <time dateTime={date}>{announcement?"Анонс: ":plainPublished?"":"Опубликовано: "}{calendarDateLabel(irkutskDay(instant.ms),false)}</time>;
}
function EventSchedule({start,end}:{start:string;end?:string|null}){
 return <time dateTime={start}>{formatUpdateSchedule(start,end)}</time>;
}
/** One preview contract for the home carousel and the Actual archive.
 * The selected feed clock determines the dates, not the surrounding layout. */
export function FreshnessCard({item,headingLevel=3,dataKey,siteDisclosure=false}:{item:FreshCard|UpdateItem;headingLevel?:2|3;dataKey?:string;siteDisclosure?:boolean}){
 const article=item.kind==="article"?safeFeedArticle(item.articlePresentation,item.key,item.canonicalHref):undefined;
 if(article)return <ExploreMaterialCard material={article} headingLevel={headingLevel} dataKey={dataKey} siteDisclosure={siteDisclosure} contextMeta={item.important?<strong>Важно</strong>:undefined} contextDate={item.dateKind==="announcement"?<EditorialDate date={item.date} announcement/>:undefined}/>;
 // A calendar item can also carry a real editorial announcement. The archive
 // exposes that clock separately; home exposes the explicit announcementAt.
 const editorial=item.dateKind!=="event"?{date:item.date,kind:item.dateKind}
  :item.announcementAt?{date:item.announcementAt,kind:"announcement" as const}
  :"editorial" in item?item.editorial:undefined;
 const nativeRouteSlug=siteDisclosure&&item.kind==="route"&&item.canonicalHref.startsWith("/map/")?item.canonicalHref.slice(5):"";
 const appRoute=nativeRouteSlug&&isValidSlug(nativeRouteSlug)?travelerHref({kind:"route",slug:nativeRouteSlug}):null;
 const actionHref=appRoute||item.canonicalHref;const leavesApp=siteDisclosure&&!appRoute;
 const actualSchedule=item.kind==="event"?("schedule" in item&&item.schedule?item.schedule:item.dateKind==="event"?{start:item.date,end:"eventEnd" in item?item.eventEnd:undefined}:undefined):undefined;
 return <EditorialCard kind={item.kind} label={labels[item.kind]} title={formatRussianText(item.title)} headingLevel={headingLevel} dataKey={dataKey}
  routeSlug={item.kind==="route"&&item.canonicalHref.startsWith("/map/")?item.canonicalHref.slice(5):undefined} media={item.kind==="event"||item.kind==="press"||item.kind==="article"||item.kind==="photo-day"&&!item.photoCredit?undefined:item.media} sourceName={item.sourceName} sourceMark={item.sourceMark} sourceMarkFrame={item.sourceMarkFrame} credit={item.kind==="photo-day"&&item.media&&item.photoCredit?<PhotoCredit {...item.photoCredit}/>:undefined}
  meta={item.important?<strong>Важно</strong>:undefined}
  editorialDate={editorial?<EditorialDate date={editorial.date} announcement={editorial.kind==="announcement"} plainPublished={item.kind==="press"}/>:undefined}
  schedule={actualSchedule?<EventSchedule {...actualSchedule}/>:undefined}
  subtitle={item.subtitle?formatRussianText(item.subtitle):undefined} summary={item.summary?formatRussianText(item.summary):undefined}
  facts={item.venue||item.address||item.price?<>{(item.venue||item.address)&&<p>{formatRussianText([item.venue,item.address].filter(Boolean).join(" · "))}</p>}{item.price&&<strong>{formatRussianText(item.kind==="event"?formatEventPrice(item.price):item.price)}</strong>}</>:undefined}
  actions={item.kind==="event"?<EventCardActions href={item.canonicalHref} title={item.title} registrationAvailable={item.registrationAvailable} siteDisclosure={siteDisclosure}/>:<EditorialCardAction href={actionHref} ariaLabel={leavesApp?actionLabel(item)+" на сайте":actionLabel(item)}>{leavesApp?action[item.kind]+" на сайте":action[item.kind]}</EditorialCardAction>}
 />;
}
export function HomeFreshness({cards}:{cards:readonly FreshCard[]}) {
 if(!cards.length)return <nav className={styles.archiveLinks} aria-label="Актуальное"><EditorialCardAction href="/updates">Смотреть всё</EditorialCardAction></nav>;
 return <section className={styles.section} aria-labelledby="home-freshness-heading" data-home-freshness data-home-section="freshness">
   <FreshnessTrack count={cards.length} header={<><h2 id="home-freshness-heading"><ManagedText field="home_freshness_heading"/></h2>
    <div className={styles.archiveLinks}><EditorialCardAction href="/updates">Смотреть всё</EditorialCardAction></div>
   </>}>{cards.map(item=><li key={item.key} className={styles.item}><FreshnessCard item={item} dataKey={item.key}/></li>)}</FreshnessTrack>
 </section>;
}
