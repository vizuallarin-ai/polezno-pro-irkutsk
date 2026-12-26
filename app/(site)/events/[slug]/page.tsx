import { ManagedText } from "@/components/cms/managed-text";
import { ShareButton } from "@/components/ui/share-button";
import { discovery, sameVenue } from "@/lib/discovery";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eventEditorialTitle,eventListSummary,formatEventPrice } from "@/lib/events/editorial";
import styles from "../events.module.css";
import { EventPoster } from "@/components/events/event-poster";
import { readPublicEvent } from "@/lib/events/registration-server";
import { canRegisterForEvent, eventDateTimeLabel, eventIsUpcoming, eventRegistrationHref, publicEventPoster } from "@/lib/events/registration";
import { projectCalendarEvent } from "@/lib/events/calendar";
import { normalizePublicHttpsUrl } from "@/lib/contact-display";
import Link from "next/link";
import { ArrowLeft, MapPin, Calendar, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { JsonLd } from "@/components/seo/json-ld";
import { eventSchema, breadcrumbSchema } from "@/lib/jsonld";
import { EVENT_CATEGORY_LABELS } from "@/lib/content-labels";
import {
  commercialInputFromDoc,
  isPublicPublishedReady,
} from "@/lib/content-readiness";
import { buildPageMetadata } from "@/lib/seo-metadata";
import { getSiteSettings } from "@/lib/site-settings";

interface PageProps {
  params: Promise<{ slug: string }>;
}

// The URL set at build time is empty; retain the published/readiness query as the runtime gate.
export const dynamicParams = true;
export const dynamic = "force-dynamic";

async function getEvent(slug: string) {
  try {
    if (!process.env.DATABASE_URL) return null;
    const { getPayloadClient } = await import("@/lib/payload");
    return await readPublicEvent(await getPayloadClient(), slug);
  } catch { return null; }
}
export async function generateStaticParams() {
  try {
    if (!process.env.DATABASE_URL) return [];
    const { getPayloadClient } = await import("@/lib/payload");
    const { PUBLISHED_STATUS_WHERE } = await import("@/lib/cms-filters");
    const payload = await getPayloadClient();
    const result = await payload.find({
      collection: "events",
      where: PUBLISHED_STATUS_WHERE,
      limit: 1000,
      depth: 0,
    });
    return result.docs
      .filter((doc) =>
        isPublicPublishedReady(
          commercialInputFromDoc("event", doc)
        )
      )
      .map((doc) => ({ slug: String(doc.slug) }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) notFound();
  const calendar = projectCalendarEvent(event);
  if (!calendar) notFound();
  const site = await getSiteSettings();
  return buildPageMetadata(
    {
      title: String(event.title),
      description: [`${eventDateTimeLabel(calendar)} · ${calendar.firstDay.slice(0,4)}`, event.description?.trim()].filter(Boolean).join(" · "),
      coverImage: publicEventPoster(event.coverImage, event.title) ?? undefined,
    },
    String(event.title),
    site,
    { path: `/events/${event.slug}` }
  );
}

export default async function EventPage({ params }: PageProps) {
  const { slug } = await params;
  const event = await getEvent(slug);

  if (!event) notFound();

  const calendar = projectCalendarEvent(event);
  if (!calendar) notFound();
  const editorial=eventEditorialTitle(calendar.title,event.subtitle);
  const fullProgram=(event.showFullDescription === true ? event.fullDescription?.trim() : null) || event.description?.trim(); const upcoming = eventIsUpcoming(event);
  const registration = canRegisterForEvent(event);
  const ticketUrl = normalizePublicHttpsUrl(event.ticketUrl);

  const { getSiteUrl } = await import("@/lib/site-url");
  const BASE_URL = getSiteUrl();
  const coverEvent = publicEventPoster(event.coverImage, event.title);
  const numericPrice =
    event.price != null && /^\d+([.,]\d+)?$/.test(String(event.price).trim())
      ? String(event.price).trim()
      : undefined;
  const venue = (await discovery()).find(item => sameVenue(item.place.title, event.venue));
  const route = event.relatedRoute;
  const tour = event.relatedExcursion;
  const links = [
    ...(venue ? [[venue.place.title, "/places/" + venue.place.slug],
      ...venue.articles.slice(0, 2).map(a => [a.title, "/explore/" + a.slug])] : []),
    ...(route && typeof route === "object" && isPublicPublishedReady(commercialInputFromDoc("route", route))
      ? [[route.title, "/map/" + route.slug]] : []),
    ...(tour && typeof tour === "object" && isPublicPublishedReady(commercialInputFromDoc("excursion", tour))
      ? [[tour.title, "/excursions/" + tour.slug]] : []),
  ];
  const eventJsonLd = eventSchema({
    title: String(event.title),
    description: String(event.description || ""),
    url: `${BASE_URL}/events/${event.slug}`,
    startDate: String(event.startDate),
    endDate: event.endDate ? String(event.endDate) : undefined,
    location: `${String(event.venue)}${event.address ? `, ${event.address}` : ""}`,
    imageUrl: coverEvent?.url,
    offers:
      ticketUrl && numericPrice
        ? { price: numericPrice, url: ticketUrl }
        : undefined,
  });
  const breadcrumbEvent = breadcrumbSchema([
    { label: "Главная", href: "/" },
    { label: "События", href: "/events" },
    { label: String(event.title), href: `/events/${event.slug}` },
  ]);

  return (
    <PublicPageFrame kind="event-detail"><article className="pt-24">
      <JsonLd data={[eventJsonLd, breadcrumbEvent]} />
      <div className="mx-auto max-w-6xl px-6 lg:px-8 py-10 lg:py-14">
        <Link href="/events" className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground mb-8">
          <ArrowLeft size={12} aria-hidden="true" /> Все события
        </Link>
        <section className={`${styles.detailHero} ${coverEvent ? styles.hasPoster : ""}`} aria-label="О мероприятии">
          <div className={styles.heroInfo}>
            <div className="flex flex-wrap gap-2 mb-4"><Badge variant="outline">{EVENT_CATEGORY_LABELS[String(event.category)] || String(event.category)}</Badge></div>
            {editorial.series && <p className={styles.series}>{editorial.series}</p>}
            <h1 className="type-page-title text-foreground mt-3 mb-5 break-words">{editorial.theme}</h1>
            <div className={styles.detailFacts}>
              <span className="inline-flex gap-2"><Calendar size={18} aria-hidden="true" />{eventDateTimeLabel(calendar)} · {calendar.firstDay.slice(0,4)}</span>
              <span className="inline-flex gap-2"><MapPin size={18} aria-hidden="true" />{String(event.venue)}{event.address ? `, ${String(event.address)}` : ""}</span>
            </div>
            {event.description && <p className={styles.heroTeaser}>{eventListSummary(event.description,260)}</p>}
            {event.price ? <p className={styles.detailPrice}><span>Стоимость участия</span><strong>{formatEventPrice(event.price)}</strong></p> : registration ? <p className="text-sm text-muted-foreground mt-4">Стоимость уточняется</p> : null}
            {registration && <div className={styles.detailAction}>
              <Link href={eventRegistrationHref(event.slug, "event-register-detail")} className="sh-button sh-button--primary" aria-label={`Записаться: ${event.title}`}>Записаться</Link>
              <p className="text-sm text-muted-foreground mt-3">Отправьте заявку. Алёна подтвердит возможность участия.</p>
            </div>}
            {upcoming && !registration && <div className={styles.detailAction}><Link className="sh-button sh-button--secondary" href={`/contact?${new URLSearchParams({intent:"event",slug:event.slug,sourceTitle:event.title,sourceBlock:"event-detail"})}#lead-form`}>Спросить о мероприятии</Link></div>}
            {!upcoming && <p className="text-sm text-muted-foreground mt-4">Мероприятие завершилось.</p>}
            <ShareButton kind="event" slug={event.slug} title={calendar.title} publicDate={`${eventDateTimeLabel(calendar)} · ${calendar.firstDay.slice(0,4)}`} />
            {ticketUrl && <a href={ticketUrl} target="_blank" rel="noopener noreferrer" className="sh-button sh-button--secondary mt-4 max-w-full">Билеты / регистрация <ExternalLink size={14} data-ui-icon aria-hidden="true"/></a>}
          </div>
          {coverEvent && <div className={styles.heroPoster}><EventPoster media={event.coverImage} title={calendar.title} detail /></div>}
        </section>
        {fullProgram && (event.showFullDescription || fullProgram.trim()!==eventListSummary(event.description,260)) && <section className={styles.program}><h2 className="type-section-title mb-2">Программа встречи</h2>{String(fullProgram).split(/\n\s*\n/u).map((paragraph,index)=><p key={index} className="type-body whitespace-pre-line text-muted-foreground leading-relaxed">{paragraph}</p>)}
        {registration && <div className={styles.detailAction}><Link href={eventRegistrationHref(event.slug,"event-register-detail")} className="sh-button sh-button--primary" aria-label={`Записаться после программы: ${event.title}`}>Записаться</Link></div>}</section>}
        {links.length > 0 && <section className="mx-auto my-8 max-w-3xl"><h2 className="type-editorial"><ManagedText field="events_slug_01" /></h2>{links.map(([title,href])=><Link key={href} href={href} className="flex min-h-11 items-center underline underline-offset-4">{title}</Link>)}</section>}
      </div>

    </article></PublicPageFrame>
  );
}
