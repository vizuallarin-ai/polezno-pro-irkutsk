import { ManagedText } from "@/components/cms/managed-text";
import { ShareButton } from "@/components/ui/share-button";
import { PhotoCredit } from "@/components/visual/photo-credit";
import { licensedCover } from "@/lib/licensed-cover";
import { PlaceLinks } from "@/components/sections/place-links";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import { CatalogBackLink } from "@/components/routes/catalog-back-link";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RelatedRouteBlock } from "@/components/cms/related-blocks";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import {
  EXCURSION_FORMAT_LABELS,
  excursionCoverUrl,
  formatExcursionDuration,
  getExcursionBySlug,
  getPublishedExcursionSlugs,
} from "@/lib/excursions";
import { buildPageMetadata } from "@/lib/seo-metadata";
import { getSiteSettings } from "@/lib/site-settings";
import { CTA, excursionContactHref } from "@/lib/cta-constants";
import { ExcursionViewTracker } from "@/components/analytics/view-trackers";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema, touristTripSchema } from "@/lib/jsonld";
import { getSiteUrl } from "@/lib/site-url";
import { draftMode } from "next/headers";
import { formatRussianText } from "@/lib/typography/russian";
import { getExcursionCoverPosition, imagePositionStyle } from "@/lib/image-art-direction";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = true;

export async function generateStaticParams() {
  const slugs = await getPublishedExcursionSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { isEnabled } = await draftMode();
  const excursion = await getExcursionBySlug(slug, { draft: isEnabled });
  if (!excursion) notFound();
  const site = await getSiteSettings();
  const metadata = buildPageMetadata(
    {
      title: excursion.title,
      shortDescription: excursion.shortDescription,
      cover: excursion.cover,
      coverUrl: excursion.coverUrl,
    },
    excursion.title,
    site,
    { path: `/excursions/${excursion.slug}` }
  );
  return isEnabled ? { ...metadata, robots: { index: false, follow: false } } : metadata;
}

export default async function ExcursionDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const { isEnabled } = await draftMode();
  const excursion = await getExcursionBySlug(slug, { draft: isEnabled });

  if (!excursion) notFound();

  const cover = excursionCoverUrl(excursion);
  const credit = licensedCover(cover);
  const showPrice =
    !excursion.priceOnRequest &&
    excursion.price != null &&
    excursion.price > 0 &&
    !excursion.pricingDetails;
  const siteUrl = getSiteUrl();
  const absoluteCover =
    cover && (cover.startsWith("http") ? cover : `${siteUrl}${cover}`);

  return (
    <PublicPageFrame kind="excursion-detail"><article className="pt-24">
      {isEnabled && <div className="mx-auto max-w-3xl px-6 lg:px-8"><div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"><span>Предпросмотр черновика - посетителям эта версия не видна.</span><Link href="/api/exit-preview" className="underline underline-offset-4">Выйти из предпросмотра</Link></div></div>}
      <JsonLd
        data={[
          touristTripSchema({
            title: excursion.title,
            description: excursion.shortDescription,
            url: `${siteUrl}/excursions/${excursion.slug}`,
            duration: excursion.duration ?? undefined,
            imageUrl: absoluteCover,
            price: showPrice ? excursion.price ?? undefined : undefined,
          }),
          breadcrumbSchema([
            { label: "Главная", href: "/" },
            { label: "Маршруты и экскурсии", href: "/map" },
            { label: excursion.title, href: `/excursions/${excursion.slug}` },
          ]),
        ]}
      />
      <ExcursionViewTracker slug={excursion.slug} title={excursion.title} />
      <div className="mx-auto max-w-6xl px-6 py-12 lg:px-8">
        <CatalogBackLink />

        <div className="flex flex-wrap gap-2 mb-4">
          <Badge variant="outline">
            {EXCURSION_FORMAT_LABELS[excursion.format] || excursion.format}
          </Badge>
          {(excursion.durationText || excursion.duration != null) && (
            <Badge variant="outline" className="gap-1">
              <Clock size={12} />
              {formatRussianText(excursion.durationText || formatExcursionDuration(excursion.duration))}
            </Badge>
          )}
        </div>

        <h1 className="type-page-title type-excursion-title max-w-[22ch] text-foreground mb-5">
          {formatRussianText(excursion.title)}
        </h1>

        <div className={cover ? "mb-8 grid items-start gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:gap-12" : "mb-8 max-w-3xl"}>
        <div className="min-w-0 border-y border-border py-4">
          <dl className="flex flex-wrap gap-x-5 gap-y-3 text-sm mb-4">
            {!excursion.pricingOptions?.length && (
              <div>
                <dt className="text-muted-foreground mb-1">Цена</dt>
                <dd className="font-medium">{showPrice ? `от ${excursion.price!.toLocaleString("ru-RU")} ₽` : "По запросу"}</dd>
              </div>
            )}
            {excursion.groupSize && (
              <div>
                <dt className="text-muted-foreground mb-1">Группа</dt>
                <dd className="font-medium">{formatRussianText(excursion.groupSize)}</dd>
              </div>
            )}
            {excursion.meetingPoint && (
              <div>
                <dt className="text-muted-foreground mb-1">Начало</dt>
                <dd className="font-medium">{formatRussianText(excursion.meetingPoint)}</dd>
              </div>
            )}
          </dl>

          {excursion.pricingOptions && excursion.pricingOptions.length > 0 && (
            <section className="mb-4 space-y-3" aria-label="Варианты программы и тарифы">
              {excursion.pricingOptions.map((option, index) => (
                <article key={`${option.variantName ?? "option"}-${index}`} className="border-t border-border pt-3">
                  {option.variantName && <h2 className="type-h3 text-foreground mb-2">{formatRussianText(option.variantName)}</h2>}
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    {option.durationText && <p className="type-body-sm text-muted-foreground">{formatRussianText(option.durationText)}</p>}
                    {option.priceAmount != null && option.priceUnit !== "request" ? (
                      <p className="type-body text-foreground">
                        <span className="whitespace-nowrap">{option.priceAmount.toLocaleString("ru-RU")} ₽</span>
                        <span className="text-muted-foreground">{option.priceUnit === "person" ? " за человека" : " · за группу"}</span>
                      </p>
                    ) : <p className="type-body-sm text-muted-foreground">Стоимость и условия - по запросу.</p>}
                  </div>
                  {option.additionalPriceAmount != null && <p className="type-body-sm text-muted-foreground mt-2">Свыше {option.additionalAfterParticipants ?? "лимита"} участников - <span className="whitespace-nowrap">{option.additionalPriceAmount.toLocaleString("ru-RU")} ₽/чел.</span></p>}
                  {option.groupSize && <p className="type-body-sm text-muted-foreground mt-2">Размер группы: {formatRussianText(option.groupSize)}</p>}
                  {option.conditions && <p className="type-body-sm text-muted-foreground mt-3 whitespace-pre-line">{formatRussianText(option.conditions)}</p>}
                </article>
              ))}
            </section>
          )}
          <Link
            href={excursionContactHref(excursion.slug, "excursion")}
            className="sh-button sh-button--primary"
          >
            {excursion.bookingCta || CTA.excursionRequest.label}
            <ArrowRight size={14} />
          </Link>
          {!isEnabled && <div className="mt-3"><ShareButton kind="excursion" slug={excursion.slug} title={excursion.title} /></div>}
        </div>

        {cover && (<figure>
          <div className="sh-excursion-cover relative aspect-[16/10] overflow-hidden rounded-[var(--sh-radius-media)] bg-muted border border-border">
            <Image
              src={cover}
              alt={excursion.cover?.alt || credit?.alt || excursion.title}
              fill
              className="object-cover image-art-crop"
              style={imagePositionStyle(getExcursionCoverPosition(excursion.slug))}
              sizes="(min-width: 1152px) 578px, (min-width: 1024px) 54vw, calc(100vw - 48px)"
              priority
            />
            {credit && <PhotoCredit className="photo-credit-overlay" author={credit.author} sourceUrl={credit.source} license={credit.license} licenseUrl={credit.licenseUrl} modification="Изображение кадрировано." />}
          </div>
          </figure>
        )}

        </div>

        <div className="max-w-3xl">
        <p className="type-body-lg text-muted-foreground mb-6 max-w-prose">
          {formatRussianText(excursion.shortDescription)}
        </p>

        {excursion.fullDescription && (
          <p className="type-body-sm text-muted-foreground mb-8 max-w-prose whitespace-pre-line">
            {formatRussianText(excursion.fullDescription)}
          </p>
        )}

        {excursion.transport && (
          <p className="type-body-sm mb-6 text-muted-foreground">
            Транспорт: {formatRussianText(excursion.transport)}
          </p>
        )}

        {excursion.includes && excursion.includes.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-medium uppercase tracking-widest text-muted-foreground mb-3">
              <ManagedText field="walks_slug_01" />
            </h2>
            <ul className="list-disc pl-5 text-sm text-foreground space-y-1">
              {excursion.includes.map((item, i) => (
                <li key={i}>{formatRussianText(item.item)}</li>
              ))}
            </ul>
          </div>
        )}

        {excursion.excludes && excursion.excludes.length > 0 && (
          <div className="mb-10">
            <h2 className="text-sm font-medium uppercase tracking-widest text-muted-foreground mb-3">
              <ManagedText field="walks_slug_02" />
            </h2>
            <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
              {excursion.excludes.map((item, i) => (
                <li key={i}>{formatRussianText(item.item)}</li>
              ))}
            </ul>
          </div>
        )}

      <PlaceLinks kind="excursions" slug={slug} />
        {excursion.relatedRoutes?.map((route) => (
          <RelatedRouteBlock key={route.slug} route={route} />
        ))}


        </div>
      </div>
    </article></PublicPageFrame>
  );
}
