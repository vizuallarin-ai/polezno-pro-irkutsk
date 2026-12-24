import { EventCalendar } from "@/components/events/event-calendar";
import { calendarSelection, formatEventCivilRange, projectCalendarEvent, eventListWhere } from "@/lib/events/calendar";
import { getMonthCalendarEvents } from "@/lib/events/calendar-server";
import { ManagedText } from "@/components/cms/managed-text";
import { SocialIconLink } from "@/components/contact/social-icon-link";
import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteSettings } from "@/lib/site-settings";
import { contactsForDisplay } from "@/lib/contact-display";
import { buildContactHref } from "@/lib/cta-constants";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, MapPin, Ticket } from "lucide-react";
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

function EventRow({
  event,
}: {
  event: {
    id: string | number;
    slug: string;
    title: string;
    category: string;
    startDate: string;
    endDate?: string | null;
    venue: string;
    address?: string | null;
    description?: string | null;
    price?: string | null;
    ticketUrl?: string | null;
    isFeatured?: boolean | null;
    coverImage?: { url?: string; alt?: string } | null;
  };
}) {
  const cover = event.coverImage as { url?: string; alt?: string } | undefined;

  return (
    <Link
      href={`/events/${event.slug}`}
      className="sh-card-interaction group grid items-start gap-4 border-b border-border px-3 py-5 hover:bg-card md:grid-cols-[120px_minmax(0,1fr)_auto] md:gap-6"
    >
      <div className="text-sm text-muted-foreground">
        <p className="font-medium text-foreground text-base">
          {formatEventCivilRange(
            String(event.startDate),
            event.endDate ? String(event.endDate) : undefined
          )}
        </p>
      </div>

      <div className="flex gap-5">
        {cover?.url && (
          <div className="relative w-20 h-20 shrink-0 overflow-hidden bg-muted hidden sm:block rounded-[var(--sh-radius-media)]">
            <Image
              src={cover.url}
              alt={cover.alt || String(event.title)}
              fill
              className="object-cover"
              sizes="80px"
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge variant="outline" className="text-xs">
              {EVENT_CATEGORY_LABELS[String(event.category)] || String(event.category)}
            </Badge>
            {event.isFeatured && (
              <Badge variant="baikal" className="text-xs">
                Рекомендуем
              </Badge>
            )}
          </div>
          <h2 className="sh-card-title type-editorial mb-2 text-pretty leading-snug text-foreground">
            {String(event.title)}
          </h2>
          {(event.venue||event.address)&&<p className="text-sm text-muted-foreground flex items-center gap-1.5">
            <MapPin size={12} className="shrink-0" />
            {event.venue||""}
            {event.address && ` · ${event.address}`}
          </p>}
          {event.description && (
            <p className="text-sm text-muted-foreground mt-2 line-clamp-2 leading-relaxed">
              {String(event.description)}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 md:flex-col md:items-end">
        {event.price && (
          <p className="text-sm font-medium text-foreground">{String(event.price)}</p>
        )}
        {event.ticketUrl && (
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest border border-border px-3 py-2 group-hover:border-foreground group-hover:text-foreground transition-colors duration-200">
            <Ticket size={11} />
            Билеты
          </span>
        )}
        <ArrowRight
          size={14}
          aria-hidden="true" className="shrink-0 text-muted-foreground"
        />
      </div>
    </Link>
  );
}

export default async function EventsPage({searchParams}: {searchParams:Promise<{month?:string|string[];day?:string|string[];view?:string|string[]}>}) {
  const selection=calendarSelection(await searchParams);
  const [{upcoming,past,unavailable},calendar]=await Promise.all([getEvents(),getMonthCalendarEvents(selection.month)]);
  const hasAny = upcoming.length > 0 || past.length > 0;

  const channels = hasAny ? null : contactsForDisplay((await getSiteSettings()).contact);
  return (
    <div className="pt-24 sh-template" data-sh-template="events">
      <div className="mx-auto max-w-7xl px-6 lg:px-8 py-8 lg:py-14">
        <div className="mb-7 lg:mb-12">
          <p className="type-caption uppercase tracking-[0.2em] text-muted-foreground mb-4">
            Событийный Иркутск
          </p>
          <h1 className="type-display-l text-foreground max-w-[18ch]">
            <ManagedText field="events_title" />
          </h1>
        </div>

        <EventCalendar selection={selection} data={calendar}/>

        {unavailable ? <section className="max-w-2xl border-y border-border py-6"><h2 className="type-h3">Список событий временно недоступен</h2><p className="mt-3 text-muted-foreground">Попробуйте обновить страницу позже.</p><Link className="sh-button sh-button--secondary mt-4" href={buildContactHref({intent:"event",sourceBlock:"calendar-unavailable"})}>Обсудить мероприятие</Link></section> : !hasAny ? (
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
                <div className="flex flex-col gap-0">
                  {upcoming.map((event) => (
                    <EventRow key={event.id} event={event as never} />
                  ))}
                </div>
              </section>
            )}

            {past.length > 0 && (
              <section>
                <h2 className="type-h2 mb-6 text-muted-foreground">
                  <ManagedText field="events_events_05" />
                </h2>
                <div className="flex flex-col gap-0 opacity-80">
                  {past.map((event) => (
                    <EventRow key={event.id} event={event as never} />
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
