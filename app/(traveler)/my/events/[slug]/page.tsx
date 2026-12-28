import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Calendar,MapPin} from "lucide-react";
import {TravelerDirectoryFrame} from "@/components/traveler/traveler-directory-frame";
import {travelerEventDetail} from "@/lib/traveler/article-event";
import {EventPoster} from "@/components/events/event-poster";
import {ShareButton} from "@/components/ui/share-button";
import {projectCalendarEvent} from "@/lib/events/calendar";
import {canRegisterForEvent,eventIsUpcoming,eventPublicDateLabel,eventRegistrationHref,publicEventPoster} from "@/lib/events/registration";
import {eventEditorialTitle,formatEventPrice} from "@/lib/events/editorial";
import {EVENT_CATEGORY_LABELS} from "@/lib/content-labels";
import {normalizePublicHttpsUrl} from "@/lib/contact-display";
import styles from "@/components/traveler/traveler-content-detail.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Мероприятие | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function TravelerEventPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const event=await travelerEventDetail(slug);if(!event)notFound();
 const calendar=projectCalendarEvent(event);if(!calendar)notFound();
 const editorial=eventEditorialTitle(calendar.title,event.subtitle);
 const now=new Date();
 const upcoming=eventIsUpcoming(event,now),registration=canRegisterForEvent(event,now);
 const date=eventPublicDateLabel(calendar);
 const ticketUrl=normalizePublicHttpsUrl(event.ticketUrl);
 const poster=publicEventPoster(event.coverImage,calendar.title);
 const program=(event.showFullDescription===true?event.fullDescription?.trim():null)||event.description?.trim();
 return <TravelerDirectoryFrame title={editorial.theme} back="/my/updates" backLabel="К актуальному" description={editorial.series||undefined}>
  <article className={styles.event}>
   <section className={poster?styles.eventWithPoster:styles.eventInfo} aria-label="О мероприятии">
    <div className={styles.eventInfo}>
     {calendar.category&&EVENT_CATEGORY_LABELS[calendar.category]&&<p className="type-meta">{EVENT_CATEGORY_LABELS[calendar.category]}</p>}
     <dl className={styles.facts}>
      <div><dt><Calendar size={18} aria-hidden="true"/>Дата и время</dt><dd>{date}</dd></div>
      {(calendar.venue||calendar.address)&&<div><dt><MapPin size={18} aria-hidden="true"/>Место</dt><dd>{[calendar.venue,calendar.address].filter(Boolean).join(", ")}</dd></div>}
      {calendar.price&&<div><dt>Стоимость участия</dt><dd><strong>{formatEventPrice(calendar.price)}</strong></dd></div>}
     </dl>
     {event.description?.trim()&&event.description.trim()!==program&&<p className={styles.body}>{event.description}</p>}
     {registration&&!calendar.price&&<p className="type-meta">Стоимость уточняется</p>}
     {!upcoming&&<p role="status" className="type-meta">Мероприятие завершилось.</p>}
     <div className={styles.actions}>
      {registration&&<Link href={eventRegistrationHref(calendar.slug,"event-register-detail")} className="sh-button sh-button--primary">Записаться на сайте</Link>}
      {upcoming&&!registration&&<Link className="sh-button sh-button--secondary" href={"/contact?"+new URLSearchParams({intent:"event",slug:calendar.slug,sourceTitle:calendar.title,sourceBlock:"event-detail"})+"#lead-form"}>Спросить о мероприятии на сайте</Link>}
      {upcoming&&ticketUrl&&<a href={ticketUrl} target="_blank" rel="noopener noreferrer" className="sh-button sh-button--secondary">Билеты / регистрация (внешний сайт)</a>}
      <ShareButton kind="event" slug={calendar.slug} title={calendar.title} publicDate={date}/>
     </div>
     {registration&&<p className="type-meta">Отправьте заявку на сайте. Алёна подтвердит возможность участия.</p>}
    </div>
    {poster&&<EventPoster media={event.coverImage} title={calendar.title} detail/>}
   </section>
   {program&&<section aria-label="Программа встречи" className={styles.related}>
    <h2 className="type-section-title">Программа встречи</h2>
    <div className={styles.body}>{program}</div>
   </section>}
  </article>
 </TravelerDirectoryFrame>;
}
