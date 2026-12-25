import Image from "next/image";
import Link from "next/link";
import { ManagedText } from "@/components/cms/managed-text";
import { formatEventCivilRange, calendarDateLabel, irkutskDay, parseEventInstant } from "@/lib/events/calendar";
import { sourceMarkImageStyle } from "@/lib/press-source-mark-frame";
import { formatEventPrice } from "@/lib/events/editorial";
import type { FreshCard } from "@/lib/home-freshness/policy";
import { formatRussianText } from "@/lib/typography/russian";
import { FreshnessTrack } from "./freshness-track";
import { CalendarDays, BookOpen, MapPinned } from "lucide-react";
import { homePreviewText } from "@/lib/home-freshness/home-preview";
import styles from "./home-freshness.module.css";
const labels={event:"Мероприятие",article:"Материал",route:"Маршрут",press:"СМИ о нас"} as const;
const action={event:"Подробнее",article:"Читать",route:"Смотреть маршрут",press:"Читать о публикации"} as const;
const civilTime=new Intl.DateTimeFormat("ru-RU",{timeZone:"Asia/Irkutsk",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function formatUpdateSchedule(startDate:string,endDate?:string|null){
 const range=formatEventCivilRange(startDate,endDate),start=parseEventInstant(startDate),end=parseEventInstant(endDate);
 if(!start||start.dateOnly)return range;
 const first=civilTime.format(start.ms);
 if(!end||end.dateOnly||end.ms<=start.ms)return range+" · "+first;
 if(irkutskDay(start.ms)===irkutskDay(end.ms))return range+" · "+first+"–"+civilTime.format(end.ms);
 return range+" · начало "+first+", окончание "+calendarDateLabel(irkutskDay(end.ms),true)+", "+civilTime.format(end.ms);
}
function FreshDate({item}:{item:FreshCard}) {
 if(item.dateKind==="event")return <time dateTime={item.date}>{formatUpdateSchedule(item.date,item.eventEnd)}</time>;
 const instant=parseEventInstant(item.date);
 if(!instant)return null;
 return <time dateTime={item.date}>{item.dateKind==="announcement"?"Анонс: ":""}{calendarDateLabel(irkutskDay(instant.ms),false)}</time>;
}
/** Shared editorial card; no duplicate source copy or generic registration action. */
export function FreshnessCard({item,schedule,headingLevel=3}:{item:FreshCard;schedule?:{start:string;end?:string|null};headingLevel?:2|3}){
 const artwork=item.media,poster=item.kind==="event"&&Boolean(artwork?.height&&artwork?.width&&artwork.height/artwork.width>1.2);
 const Heading=headingLevel===2?"h2":"h3";
 return <article className={styles.card}>
  {artwork&&<figure className={poster?styles.poster:styles.artwork}>
    <Image src={artwork.url} alt={artwork.alt||""} width={artwork.width||800} height={artwork.height||600}
      sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 30vw" className={styles.image}/>
    {artwork.caption&&<figcaption>{formatRussianText(artwork.caption)}</figcaption>}
  </figure>}
  <div className={styles.copy}>
    <p className={styles.meta}><span>{labels[item.kind]}</span><FreshDate item={item}/>{item.important&&<strong>Важно</strong>}</p>
    {item.sourceName&&<div className={styles.sourceLine}>{item.sourceMark?.url?<span data-press-source-mark="circle" className={styles.sourceLogo} aria-hidden="true"><Image src={item.sourceMark.url} alt="" width={140} height={140} className="max-w-none" style={sourceMarkImageStyle(item.sourceMarkFrame,item.sourceMark)}/></span>:<span data-press-source-mark="circle" className={styles.sourceInitials} aria-hidden="true">{item.sourceName.trim().split(/\s+/u).slice(0,2).map(word=>word[0]).join("").toUpperCase()}</span>}<p className={styles.source}>{formatRussianText(item.sourceName)}</p></div>}
    <Heading className={styles.cardTitle}>{formatRussianText(item.title)}</Heading>
    {item.subtitle&&<p className={styles.source}>{formatRussianText(item.subtitle)}</p>}
    {item.dateKind!=="event"&&schedule&&<p className={styles.source}>Мероприятие: <time dateTime={schedule.start}>{formatUpdateSchedule(schedule.start,schedule.end)}</time></p>}
    {item.summary&&<p className={styles.summary}>{formatRussianText(item.summary)}</p>}
    {item.venue&&<p className={styles.source}>{formatRussianText(item.venue)}</p>}{item.price&&<p className={styles.price}>{formatRussianText(item.kind==="event"?formatEventPrice(item.price):item.price)}</p>}
    <Link className={styles.action} href={item.canonicalHref} aria-label={action[item.kind]+": "+item.title}>{action[item.kind]} <span aria-hidden="true">→</span></Link>
  </div>
 </article>;
}
/** Publication preview only on the homepage, not the /updates archive card. */
function HomeFreshnessCard({item}:{item:FreshCard}){
 const artwork=item.media;
 const poster=item.kind==="event"&&Boolean(artwork?.height&&artwork?.width&&artwork.height/artwork.width>1.2);
 const narrowPhoto=Boolean(!poster&&artwork?.height&&artwork?.width&&artwork.height/artwork.width>.9);
 const summary=homePreviewText(item.summary);
 const editorialDate=item.kind==="event"?item.announcementAt:item.date;
 const editorialInstant=parseEventInstant(editorialDate);
 const eventLabel=item.kind==="event"?"Ближайшее событие":labels[item.kind];
 const publicationLabel=item.kind==="event"||item.dateKind==="announcement"?"Анонс: ":"Опубликовано: ";
 const Icon=item.kind==="event"?CalendarDays:item.kind==="route"?MapPinned:BookOpen;
 const sourceMark=item.sourceMark?.url?<span data-press-source-mark="circle" className={styles.sourceLogo} aria-hidden="true"><Image src={item.sourceMark.url} alt="" width={140} height={140} className="max-w-none" style={sourceMarkImageStyle(item.sourceMarkFrame,item.sourceMark)}/></span>:<span className={styles.sourceInitials} aria-hidden="true">{item.sourceName?.trim().split(/\s+/u).slice(0,2).map(word=>word[0]).join("").toUpperCase()}</span>;
 const schedule=<time dateTime={item.date}>{formatUpdateSchedule(item.date,item.eventEnd)}</time>;
 return <article className={styles.homeCard} data-fresh-kind={item.kind} data-fresh-key={item.key}>
  <figure className={styles.homeFigure}>
    <div className={styles.homeMedia} data-home-media={poster?"poster":narrowPhoto?"portrait":artwork?"image":item.kind==="press"?"source":"type"}>
      {artwork?poster?<div className={styles.posterStrip}>
        <Image src={artwork.url} alt={artwork.alt||""} width={artwork.width||800} height={artwork.height||600} sizes="150px" className={styles.posterThumb}/>
        <div className={styles.posterNote}><span>Афиша</span><strong>Дата события</strong>{schedule}</div>
      </div>:narrowPhoto?<div className={styles.portraitStrip}>
        <Image src={artwork.url} alt={artwork.alt||""} width={artwork.width||800} height={artwork.height||600} sizes="(max-width:600px) 45vw, 220px" className={styles.portraitThumb}/>
        <div className={styles.portraitNote}><span>Фотоматериал</span><strong>{formatRussianText(item.sourceName||labels[item.kind])}</strong></div>
      </div>:<Image src={artwork.url} alt={artwork.alt||""} width={artwork.width||800} height={artwork.height||600} sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={styles.previewImage}/>
      :item.kind==="press"?<div className={styles.outletVisual}>{sourceMark}<span>СМИ о нас</span><strong>{formatRussianText(item.sourceName||"")}</strong></div>
      :<div className={styles.typeVisual}><Icon size={30} aria-hidden="true"/><strong>{eventLabel}</strong></div>}
    </div>
    {artwork?.caption&&<figcaption className={styles.homeCredit}>{formatRussianText(artwork.caption)}</figcaption>}
  </figure>
  <div className={styles.homeCopy}>
    <p className={styles.homeMeta}><span>{eventLabel}</span>{item.important&&<strong>Важно</strong>}</p>
    {editorialInstant&&<p className={styles.homeDate}><time dateTime={editorialDate}>{publicationLabel}{calendarDateLabel(irkutskDay(editorialInstant.ms),false)}</time></p>}
    {item.kind==="event"&&!poster&&<p className={styles.homeDate}>Дата события: {schedule}</p>}
    {item.sourceName&&artwork&&!narrowPhoto&&<p className={styles.homeSource}>{formatRussianText(item.sourceName)}</p>}
    <h3 className={styles.homeTitle}>{formatRussianText(item.title)}</h3>
    {item.subtitle&&<p className={styles.homeSource}>{formatRussianText(item.subtitle)}</p>}
    {summary&&<p className={styles.homeSummary}>{formatRussianText(summary)}</p>}
    {item.price&&<p className={styles.homePrice}>{formatRussianText(item.kind==="event"?formatEventPrice(item.price):item.price)}</p>}
    <Link className={styles.action} href={item.canonicalHref} aria-label={action[item.kind]+": "+item.title}>{action[item.kind]} <span aria-hidden="true">→</span></Link>
  </div>
 </article>;
}
export function HomeFreshness({cards}:{cards:readonly FreshCard[]}) {
 if(!cards.length)return <nav className={styles.archiveLinks} aria-label="Обновления портала"><Link href="/updates">Все обновления портала <span aria-hidden="true">→</span></Link></nav>;
 const hasPress=cards.some(card=>card.kind==="press"),hasArticles=cards.some(card=>card.kind==="article");
 return <section className={styles.section} aria-labelledby="home-freshness-heading" data-home-freshness>
   <div className={styles.heading}><h2 id="home-freshness-heading"><ManagedText field="home_freshness_heading"/></h2>
    <div className={styles.archiveLinks}><Link href="/updates">Все обновления портала <span aria-hidden="true">→</span></Link>{hasArticles&&<Link href="/explore">Все материалы</Link>}{hasPress&&<Link href="/press">Все публикации СМИ</Link>}</div>
   </div>
   <FreshnessTrack count={cards.length}>{cards.map(item=><li key={item.key} className={styles.item}><HomeFreshnessCard item={item}/></li>)}</FreshnessTrack>
 </section>;
}