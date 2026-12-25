import { EventCalendar } from "@/components/events/event-calendar";
import { calendarSelection, projectCalendarEvent, eventListWhere, isCalendarRequested, agendaCalendarHref } from "@/lib/events/calendar";
import { getMonthCalendarEvents } from "@/lib/events/calendar-server";
import { ManagedText } from "@/components/cms/managed-text";
import { SocialIconLink } from "@/components/contact/social-icon-link";
import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteSettings } from "@/lib/site-settings";
import { contactsForDisplay } from "@/lib/contact-display";
import { buildContactHref } from "@/lib/cta-constants";
import type { Event } from "@/payload-types";
import { eventEditorialTitle,eventListSummary,formatEventPrice } from "@/lib/events/editorial";
import { EditorialCard, EditorialCardAction } from "@/components/visual/editorial-card";

import { canRegisterForEvent, eventDateTimeLabel, eventRegistrationHref, publicEventPoster } from "@/lib/events/registration";
import styles from "./events.module.css";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, List, MapPin, Ticket } from "lucide-react";
import { EVENT_CATEGORY_LABELS } from "@/lib/content-labels";
import { robotsForContentPresence } from "@/lib/seo/robots-policy";
import { formatPublicTextFields } from "@/lib/typography/russian";

// The release is built against an empty disposable database, not the live publication set.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { upcoming, past } = await getEvents();
  const hasAny = upcoming.length > 0 || past.length > 0;
  return sectionMetadata("/events", {
    title: "События в Иркутске - фестивали, концерты, выставки",
    description:
      "Календарь событий Иркутска: фестивали, концерты, выставки, ледовые события и гастрономические мероприятия.",
    alternates: { canonical: "/events" },
    robots: robotsForContentPresence(hasAny),
  });
}


async function getEvents() {
  try {
    if (!process.env.DATABASE_URL) return { upcoming: [], past: [], unavailable:true };
    const { getPayloadClient } = await import("@/lib/payload");
    const now=new Date();
    const payload = await getPayloadClient();

    const [upcomingRes, pastRes] = await Promise.all([
      payload.find({
        collection: "events",
        where: eventListWhere(now,"upcoming"),
        overrideAccess:false,
        limit: 50,
        sort: "startDate",
        depth: 1,
      }),
      payload.find({
        collection: "events",
        where: eventListWhere(now,"past"),
        overrideAccess:false,
        limit: 20,
        sort: "-startDate",
        depth: 1,
      }),
    ]);

    return {
      upcoming: upcomingRes.docs.filter(doc=>projectCalendarEvent(doc)!==null).map(formatPublicTextFields),
      past: pastRes.docs.filter(doc=>projectCalendarEvent(doc)!==null).map(formatPublicTextFields),
      unavailable:false,
    };
  } catch {
    return { upcoming: [], past: [], unavailable:true };
  }
}

function EventRow({ event, upcoming }: { event: Event; upcoming: boolean }) {
  const calendar = projectCalendarEvent(event);
  if (!calendar) return null;
  const href = `/events/${encodeURIComponent(calendar.slug)}`;
  const registration = upcoming && canRegisterForEvent(event);
  const editorial=eventEditorialTitle(calendar.title,event.subtitle); const summary=eventListSummary(event.description);
  const poster=publicEventPoster(event.coverImage,calendar.title);
  const media=poster?{...poster,caption:typeof event.coverImage==="object"&&event.coverImage?event.coverImage.caption:undefined}:undefined;
  return <EditorialCard kind="event" label={upcoming?"Мероприятие":"Прошедшее событие"} media={media}
    title={<Link href={href}>{editorial.theme}</Link>}
    schedule={<time dateTime={calendar.startDate}>{eventDateTimeLabel(calendar)}</time>}
    meta={<>{calendar.category&&<Badge variant="outline" className="text-xs">{EVENT_CATEGORY_LABELS[calendar.category]||calendar.category}</Badge>}
      {event.isFeatured&&<Badge variant="baikal" className="text-xs">Рекомендуем</Badge>}</>}
    subtitle={editorial.series||undefined} summary={summary||undefined}
    facts={<>{(calendar.venue||calendar.address)&&<p className="flex items-start gap-1.5"><MapPin size={14} aria-hidden="true" className="shrink-0 mt-0.5"/>{[calendar.venue,calendar.address].filter(Boolean).join(" · ")}</p>}
      {calendar.price?<p>Стоимость: <strong>{formatEventPrice(calendar.price)}</strong></p>:registration?<p>Стоимость уточняется</p>:null}
      {!upcoming&&<p>Мероприятие завершилось</p>}</>}
    actions={<>{registration&&<EditorialCardAction href={eventRegistrationHref(calendar.slug,"event-register-list")} primary ariaLabel={"Записаться: "+calendar.title}>Записаться</EditorialCardAction>}
      <EditorialCardAction href={href} ariaLabel={"Подробнее: "+calendar.title}>Подробнее</EditorialCardAction>
      {event.ticketUrl&&<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><Ticket size={14} aria-hidden="true"/>Билеты</span>}</>}
  />;
}export default async function EventsPage({searchParams}: {searchParams:Promise<{month?:string|string[];day?:string|string[];view?:string|string[]}>}) {
  const query=await searchParams; const selection=calendarSelection(query); const calendarMode=isCalendarRequested(query);
  const [{upcoming,past,unavailable},calendar]=await Promise.all([
    calendarMode ? Promise.resolve({upcoming:[] as Event[],past:[] as Event[],unavailable:false}) : getEvents(),
    calendarMode ? getMonthCalendarEvents(selection.month) : Promise.resolve(null),
  ]);
  const calendarLink=agendaCalendarHref(upcoming.flatMap(event=>{const item=projectCalendarEvent(event);return item?[item]:[];}),selection.today);
  const hasAny = upcoming.length > 0 || past.length > 0;

  const channels = calendarMode || hasAny || unavailable ? null : contactsForDisplay((await getSiteSettings()).contact);
  return (
    <div className="pt-24 sh-template" data-sh-template="events">
      <div className="mx-auto max-w-7xl px-6 lg:px-8 py-8 lg:py-14">
        <div className="mb-7 lg:mb-12">
          <p className="type-caption uppercase tracking-[0.2em] text-muted-foreground mb-4">
            Событийный Иркутск
          </p>
          <div className={styles.pageHeading}>
            <h1 className="type-display-l text-foreground max-w-[18ch]">
              <ManagedText field="events_title" />
            </h1>
            <Link href={calendarMode?"/events":calendarLink} prefetch={false}
              className="sh-button sh-button--secondary" data-events-mode-toggle>
              {calendarMode?<List size={18} aria-hidden="true"/>:<CalendarDays size={18} aria-hidden="true"/>}
              {calendarMode?"К ближайшим событиям":"По календарю"}
            </Link>
          </div>
        </div>

        {calendarMode&&calendar?<EventCalendar selection={selection} data={calendar}/>:
        unavailable ? <section className="max-w-2xl border-y border-border py-6"><h2 className="type-h3">Список событий временно недоступен</h2><p className="mt-3 text-muted-foreground">Попробуйте обновить страницу позже.</p><Link className="sh-button sh-button--secondary mt-4" href={buildContactHref({intent:"event",sourceBlock:"calendar-unavailable"})}>Обсудить мероприятие</Link></section> : !hasAny ? (
          <section className="max-w-2xl border-y border-border py-6">
            <h2 className="type-h3"><ManagedText field="events_events_01" /></h2>
            <p className="mt-3 text-muted-foreground">
              {channels?.telegram || channels?.max ? <ManagedText field="events_events_02" /> : <ManagedText field="events_events_03" />}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {channels?.telegram && <SocialIconLink brand="telegram" href={channels.telegram} label="Анонсы в Telegram" newTab={false} />}
              {channels?.max && <SocialIconLink brand="max" href={channels.max} label="Анонсы в MAX" newTab={false} />}
              <Link className="sh-button sh-button--secondary" href={buildContactHref({ intent: "event", sourceBlock: "prelaunch-events" })}>Предложить событие</Link>
            </div>
          </section>
        ) : (
          <>
            {upcoming.length > 0 && (
              <section className="mb-7 lg:mb-12">
                <h2 className="type-h2 mb-6"><ManagedText field="events_events_04" /></h2>
                <div className={styles.cards}>
                  {upcoming.map((event) => (
                    <EventRow key={event.id} event={event} upcoming={true} />
                  ))}
                </div>
              </section>
            )}

            {past.length > 0 && (
              <section>
                <h2 className="type-h2 mb-6 text-muted-foreground">
                  <ManagedText field="events_events_05" />
                </h2>
                <div className={styles.cards}>
                  {past.map((event) => (
                    <EventRow key={event.id} event={event} upcoming={false} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
