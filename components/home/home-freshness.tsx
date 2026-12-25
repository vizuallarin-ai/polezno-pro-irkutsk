import Image from "next/image";
import Link from "next/link";
import { ManagedText } from "@/components/cms/managed-text";
import { formatEventCivilRange, calendarDateLabel, irkutskDay, parseEventInstant } from "@/lib/events/calendar";
import type { FreshCard } from "@/lib/home-freshness/policy";
import { formatRussianText } from "@/lib/typography/russian";
import { FreshnessTrack } from "./freshness-track";
import styles from "./home-freshness.module.css";
const labels={event:"Мероприятие",article:"Материал",route:"Маршрут",press:"СМИ о нас"} as const;
const action={event:"Подробнее",article:"Читать",route:"Смотреть маршрут",press:"Читать о публикации"} as const;
function FreshDate({item}:{item:FreshCard}) {
 if(item.dateKind==="event")return <time dateTime={item.date}>{formatEventCivilRange(item.date,item.eventEnd)}</time>;
 const instant=parseEventInstant(item.date);
 if(!instant)return null;
 return <time dateTime={item.date}>{item.dateKind==="announcement"?"Анонс: ":""}{calendarDateLabel(irkutskDay(instant.ms),false)}</time>;
}
export function HomeFreshness({cards}:{cards:readonly FreshCard[]}) {
 if(!cards.length)return null;
 const hasPress=cards.some(card=>card.kind==="press"),hasArticles=cards.some(card=>card.kind==="article");
 return <section className={styles.section} aria-labelledby="home-freshness-heading" data-home-freshness>
   <div className={styles.heading}><h2 id="home-freshness-heading"><ManagedText field="home_freshness_heading"/></h2>
    <div className={styles.archiveLinks}>{hasArticles&&<Link href="/explore">Все материалы</Link>}{hasPress&&<Link href="/press">Все публикации СМИ</Link>}</div>
   </div>
   <FreshnessTrack count={cards.length}>{cards.map(item=>{
    const artwork=item.media??item.sourceMark,mark=!item.media&&Boolean(item.sourceMark),poster=item.kind==="event"&&Boolean(artwork?.height&&artwork?.width&&artwork.height/artwork.width>1.2);
    return <li key={item.key} className={styles.item}><article className={styles.card}>
      {artwork&&<figure className={mark?styles.mark:poster?styles.poster:styles.artwork}>
        <Image src={artwork.url} alt={artwork.alt||""} width={artwork.width||800} height={artwork.height||600}
          sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 30vw" className={styles.image}/>
        {artwork.caption&&<figcaption>{formatRussianText(artwork.caption)}</figcaption>}
      </figure>}
      <div className={styles.copy}>
        <p className={styles.meta}><span>{labels[item.kind]}</span><FreshDate item={item}/>{item.important&&<strong>Важно</strong>}</p>
        {item.sourceName&&<p className={styles.source}>{formatRussianText(item.sourceName)}</p>}
        <h3>{formatRussianText(item.title)}</h3>
        {item.summary&&<p className={styles.summary}>{formatRussianText(item.summary)}</p>}
        {item.venue&&<p className={styles.source}>{formatRussianText(item.venue)}</p>}{item.price&&<p className={styles.price}>{formatRussianText(item.price)}</p>}
        <Link className={styles.action} href={item.canonicalHref} aria-label={action[item.kind]+": "+item.title}>{action[item.kind]} <span aria-hidden="true">→</span></Link>
      </div>
    </article></li>;
   })}</FreshnessTrack>
 </section>;
}