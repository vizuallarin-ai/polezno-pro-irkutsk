import { ManagedText } from "@/components/cms/managed-text";
import { discovery, sameVenue } from "@/lib/discovery";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eventEditorialTitle } from "@/lib/events/editorial";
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
  const site = await getSiteSettings();
  return buildPageMetadata(
    {
      title: String(event.title),
      description: String(event.description || ""),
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
      <div className="mx-auto max-w-3xl px-6 lg:px-8 py-12">
        <Link
          href="/events"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors duration-200 mb-10"
        >
          <ArrowLeft size={12} />
          Все события
        </Link>

        <div className="flex flex-wrap gap-2 mb-4">
          <Badge variant="outline">
            {EVENT_CATEGORY_LABELS[String(event.category)] ||
              String(event.category)}
          </Badge>
        </div>

        {editorial.series && <p className={styles.series}>{editorial.series}</p>}
        <h1 className="type-page-title text-foreground mb-5 break-words">
          {editorial.theme}
        </h1>

        <div className={styles.detailFacts}>
          <span className="inline-flex items-center gap-1.5">
            <Calendar size={18} aria-hidden="true" />
            {eventDateTimeLabel(calendar)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={18} aria-hidden="true" />
            {String(event.venue)}
            {event.address ? `, ${String(event.address)}` : ""}
          </span>
        </div>

        <EventPoster media={event.coverImage} title={calendar.title} detail />

        {fullProgram && <section className={styles.program}><h2 className="type-section-title mb-5">Программа встречи</h2>{String(fullProgram).split(/\n\s*\n/u).map((paragraph,index)=><p key={index} className="type-body whitespace-pre-line text-muted-foreground leading-relaxed">{paragraph}</p>)}</section>}

        {event.price ? <p className={styles.detailPrice}><span>Стоимость участия</span><strong>{event.price}</strong></p> : registration ? <p className="text-sm text-muted-foreground mb-6">Стоимость уточняется</p> : null}
        {registration && <div className="mb-8">
          <Link href={eventRegistrationHref(event.slug, "event-register-detail")} className="sh-button sh-button--primary" aria-label={`Записаться: ${event.title}`}>Записаться</Link>
          <p className="text-sm text-muted-foreground mt-3">Отправьте заявку. Алёна подтвердит возможность участия.</p>
        </div>}
        {upcoming && !registration && (
          <div className="mb-6">
            <Link
              className="cta-label cta-primary type-button"
              href={`/contact?${new URLSearchParams({
                intent: "event",
                slug: event.slug,
                sourceTitle: event.title,
                sourceBlock: "event-detail",
              })}#lead-form`}
            >
              Спросить о мероприятии
            </Link>
          </div>
        )}
        {!upcoming && <p className="text-sm text-muted-foreground mb-6">Мероприятие завершилось.</p>}
        {links.length > 0 && (
          <section className="my-8">
            <h2 className="type-editorial"><ManagedText field="events_slug_01" /></h2>
            {links.map(([title, href]) => (
              <Link key={href} href={href} className="flex min-h-11 items-center underline underline-offset-4">{title}</Link>
            ))}
          </section>
        )}

        {ticketUrl && (
          <a
            href={ticketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-medium text-foreground underline-offset-4 hover:underline"
          >
            Билеты / регистрация
            <ExternalLink size={14} />
          </a>
        )}
      </div>
    </article></PublicPageFrame>
  );
}
