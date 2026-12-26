import { catalogPublicMedia } from "@/lib/catalog-card-media";
import type { EditorialCardMedia } from "@/components/visual/editorial-card";
import { PUBLISHED_STATUS_WHERE } from "@/lib/cms-filters";
import {
  commercialInputFromDoc,
  isPublicPublishedReady,
} from "@/lib/content-readiness";
import { toUnknownRecord } from "@/lib/unknown-record";
import { formatPublicTextFields } from "@/lib/typography/russian";

export const EXCURSION_FORMAT_LABELS: Record<string, string> = {
  walking: "Пешая",
  bus: "Автобусная",
  gastro: "Гастро",
  author: "Авторская",
  corporate: "Корпоративная",
  baikal: "Байкал",
  night: "Ночная",
  automobile: "Автомобильная",
  cycling: "Вело",
};

export type ExcursionDoc = {
  id: string | number;
  slug: string;
  title: string;
  shortDescription: string;
  fullDescription?: string | null;
  format: string;
  price?: number | null;
  priceOnRequest?: boolean | null;
  duration?: number | null;
  durationText?: string | null;
  pricingDetails?: string | null;
  pricingOptions?: Array<{ variantName?: string | null; durationText?: string | null; priceAmount?: number | null; priceUnit: "group" | "person" | "request"; groupSize?: string | null; additionalPriceAmount?: number | null; additionalAfterParticipants?: number | null; conditions?: string | null }> | null;
  bookingCta?: string | null;
  ownerTermsConfirmed?: boolean | null;
  groupSize?: string | null;
  meetingPoint?: string | null;
  transport?: string | null;
  coverUrl?: string | null;
  cover?: { url?: string; alt?: string } | null;
  coverMedia?: EditorialCardMedia;
  includes?: Array<{ item: string }> | null;
  excludes?: Array<{ item: string }> | null;
  relatedRoutes?: Array<{
    slug: string;
    title: string;
    description?: string | null;
  }> | null;
  showInRoutesPage?: boolean | null;
  recommended?: boolean;
};

/** Public excursion cards must not expose an inaccessible media relation or draft. */
export function isReadyExcursionDoc(input: object): boolean {
  const doc = toUnknownRecord(input);
  const seo = doc.seo && typeof doc.seo === "object" ? toUnknownRecord(doc.seo) : {};
  const readableMedia = (ref: unknown) =>
    ref == null || (typeof ref === "object" && "visibility" in ref && ref.visibility === "public");
  return readableMedia(doc.cover) && readableMedia(seo.image) &&
    isPublicPublishedReady(commercialInputFromDoc("excursion", doc));
}
export async function getPublishedExcursions(options: { draft?: boolean; editorialOrder?: boolean } = {}): Promise<ExcursionDoc[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const result = await payload.find({
      collection: "excursions",
      where: options.draft ? { status: { equals: "draft" } } : PUBLISHED_STATUS_WHERE,
      draft: Boolean(options.draft),
      overrideAccess: Boolean(options.draft),
      limit: 50,
      sort: options.editorialOrder ? ["_order", "-updatedAt", "id"] : ["-updatedAt", "id"],
      depth: 2,
    });
    return result.docs
      .filter((doc) => options.draft || isReadyExcursionDoc(doc))
      .map((doc) => mapExcursionDoc(doc))
      .filter((e) => options.draft || isPublicPublishedReady({
          kind: "excursion",
          status: "published",
          title: e.title,
          slug: e.slug,
          shortDescription: e.shortDescription,
          altTexts: [e.cover?.alt],
          mediaUrls: [e.cover?.url, e.coverUrl],
        }));
  } catch {
    return [];
  }
}

export async function getExcursionBySlug(
  slug: string,
  options: { draft?: boolean } = {}
): Promise<ExcursionDoc | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const result = await payload.find({
      collection: "excursions",
      where: options.draft
        ? { slug: { equals: slug } }
        : { and: [{ slug: { equals: slug } }, PUBLISHED_STATUS_WHERE] },
      draft: Boolean(options.draft),
      overrideAccess: Boolean(options.draft),
      limit: 1,
      depth: 2,
    });
    const doc = result.docs[0];
    if (!doc || (!options.draft && !isReadyExcursionDoc(doc))) return null;
    const mapped = mapExcursionDoc(doc);
    if (options.draft) return mapped;
    if (
      !isPublicPublishedReady({
        kind: "excursion",
        status: "published",
        title: mapped.title,
        slug: mapped.slug,
        shortDescription: mapped.shortDescription,
        altTexts: [mapped.cover?.alt],
        mediaUrls: [mapped.cover?.url, mapped.coverUrl],
      })
    ) {
      return null;
    }
    return mapped;
  } catch {
    return null;
  }
}

/** Slugs for SSG: published-ready excursions only. */
export async function getPublishedExcursionSlugs(): Promise<string[]> {
  const list = await getPublishedExcursions();
  return list.map((e) => e.slug);
}

export function mapExcursionDoc(input: object): ExcursionDoc {
  const doc = toUnknownRecord(input);
  const relatedRoutes = Array.isArray(doc.relatedRoutes)
    ? doc.relatedRoutes
        .filter((r) => r && typeof r === "object" && "slug" in r && isPublicPublishedReady(commercialInputFromDoc("route", r)))
        .map((r) => ({
          slug: String((r as { slug: string }).slug),
          title: String((r as { title: string }).title),
          description: (r as { description?: string }).description
            ? String((r as { description: string }).description)
            : undefined,
        }))
    : null;

  return formatPublicTextFields({
    id: doc.id as string | number,
    slug: String(doc.slug),
    title: String(doc.title),
    shortDescription: String(doc.shortDescription),
    fullDescription: doc.fullDescription ? String(doc.fullDescription).replace("Маршрут по PDF:", "Маршрут:") : null,
    format: String(doc.format),
    price: doc.price != null ? Number(doc.price) : null,
    priceOnRequest: Boolean(doc.priceOnRequest),
    duration: doc.duration != null ? Number(doc.duration) : null,
    durationText: doc.durationText ? String(doc.durationText).split(/;[^;]*PDF/i)[0] : null,
    pricingDetails: doc.pricingDetails ? String(doc.pricingDetails) : null,
    pricingOptions: Array.isArray(doc.pricingOptions) ? (doc.pricingOptions as NonNullable<ExcursionDoc["pricingOptions"]>).map(option => ({
      ...option,
      groupSize: /PDF/i.test(option.groupSize ?? "") ? null : option.groupSize,
      conditions: option.conditions?.replace(/;\s*в PDF .*$/i, ".").replace(/\s*В общем описании PDF .*$/i, ""),
    })) : null,
    bookingCta: doc.bookingCta ? String(doc.bookingCta) : null,
    ownerTermsConfirmed: Boolean(doc.ownerTermsConfirmed),
    groupSize: doc.groupSize && !/PDF/i.test(String(doc.groupSize)) ? String(doc.groupSize) : null,
    meetingPoint: doc.meetingPoint ? String(doc.meetingPoint).split(/;[^;]*PDF/i)[0] : null,
    transport: doc.transport ? String(doc.transport).replace(/ по PDF\./gi, ".") : null,
    coverUrl: doc.coverUrl ? String(doc.coverUrl) : null,
    cover: doc.cover as ExcursionDoc["cover"],
    coverMedia: catalogPublicMedia(doc.cover, doc.cardPresentation),
    includes: doc.includes as ExcursionDoc["includes"],
    excludes: doc.excludes as ExcursionDoc["excludes"],
    relatedRoutes,
    showInRoutesPage: doc.showInRoutesPage !== false,
    recommended: doc.recommended === true,
  });
}

/** First published excursion linked to a route slug, if any. */
export async function getExcursionForRoute(
  routeSlug: string
): Promise<ExcursionDoc | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const routeRes = await payload.find({
      collection: "routes",
      overrideAccess: false,
      where: { slug: { equals: routeSlug } },
      limit: 1,
      depth: 0,
    });
    const routeId = routeRes.docs[0]?.id;
    if (!routeId) return null;

    const result = await payload.find({
      collection: "excursions",
      overrideAccess: false,
      where: {
        and: [
          PUBLISHED_STATUS_WHERE,
          { relatedRoutes: { contains: routeId } },
        ],
      },
      limit: 1,
      depth: 1,
    });
    const doc = result.docs[0];
    if (!doc || !isReadyExcursionDoc(doc)) return null;
    return formatPublicTextFields({
      id: doc.id,
      slug: String(doc.slug),
      title: String(doc.title),
      shortDescription: String(doc.shortDescription),
      format: String(doc.format),
      price: doc.price != null ? Number(doc.price) : null,
      duration: doc.duration != null ? Number(doc.duration) : null,
    });
  } catch {
    return null;
  }
}

export function formatExcursionDuration(minutes: number | null | undefined): string {
  if (!minutes) return "";
  if (minutes >= 240) return "Полдня";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h} ч`;
  if (h === 0) return `${m} мин`;
  return `${h} ч ${m} мин`;
}

export function excursionCoverUrl(excursion: ExcursionDoc): string | undefined {
  return excursion.cover?.url || excursion.coverUrl || undefined;
}
