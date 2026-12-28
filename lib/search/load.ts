import { cache } from "react";
import { getPayloadClient } from "@/lib/payload";
import { publicPlaces } from "@/lib/discovery";
import {
  ARTICLE_PUBLISHED_WHERE,
  PHOTO_PUBLISHED_WHERE,
  MAKER_PUBLISHED_WHERE,
  PUBLISHED_STATUS_WHERE,
  upcomingEventsWhere,
  catalogProductsWhere,
} from "@/lib/cms-filters";
import { BUSINESS_DIRECTIONS } from "@/lib/business-constants";
import { buildCatalog, type Source, type Row } from "./catalog";
import { getPublishedPartnersForSearch } from "@/lib/passport-public-data";
import { readPartnerSearchFeed } from "./partners";

import { publicMediaSignal, readinessMediaIds, withPublicMedia } from "./media";

const LIMIT = 256; // The current public corpus is much smaller. Never label a bounded/error response "complete".
const common = {
  limit: LIMIT + 1,
  depth: 0,
  draft: false,
  overrideAccess: false,
  sort: "id",
} as const;
const title = { id: true, slug: true, title: true, status: true } as const;
const withSeo = { ...title, seo: { image: true } } as const;
type Kind = Source["kind"];
type Page = { docs: object[]; hasNextPage?: boolean };

export const loadCatalog = cache(async () => {
  let limited = false,
    failed = false;
  const feeds: Source[] = [];
  if (!process.env.DATABASE_URL)
    return { entries: buildCatalog([]), limited, failed: true };
  try {
    const p = await getPayloadClient();
    const availableServices = new Set(BUSINESS_DIRECTIONS.map((d) => d.id));
    const jobs: [Kind, () => Promise<Page>][] = [
      [
        "article",
        () =>
          p.find({
            ...common,
            collection: "articles",
            where: ARTICLE_PUBLISHED_WHERE,
            select: {
              ...withSeo,
              _status: true,
              excerpt: true,
              subtitle: true,
              category: true,
              tags: true,
              street: true,
              district: true,
              coverImage: true,
              coverUrl: true,
              relatedPlaces: true,
              relatedRoute: true,
              relatedExcursion: true,
            },
          }),
      ],
      [
        "excursion",
        () =>
          p.find({
            ...common,
            collection: "excursions",
            where: PUBLISHED_STATUS_WHERE,
            select: {
              ...withSeo,
              shortDescription: true,
              format: true,
              cover: true,
              coverUrl: true,
              relatedRoutes: true,
              guide: true,
            },
          }),
      ],
      [
        "route",
        () =>
          p.find({
            ...common,
            collection: "routes",
            where: PUBLISHED_STATUS_WHERE,
            select: {
              ...withSeo,
              description: true,
              tags: true,
              cover: true,
              coverUrl: true,
              guide: true,
            },
          }),
      ],
      [
        "photo",
        () =>
          p.find({
            ...common,
            collection: "photos",
            where: {
              and: [
                PHOTO_PUBLISHED_WHERE,
                { permissionConfirmed: { equals: true } },
              ],
            },
            select: {
              ...withSeo,
              description: true,
              category: true,
              place: true,
              street: true,
              district: true,
              authorName: true,
              image: true,
              rightsType: true,
              permissionConfirmed: true,
              moderationStatus: true,
              relatedRoutes: true,
              relatedArticles: true,
              pairedPhoto: true,
            },
          }),
      ],
      [
        "event",
        () =>
          p.find({
            ...common,
            collection: "events",
            where: upcomingEventsWhere(),
            select: {
              ...withSeo,
              description: true,
              isPast: true,
              startDate: true,
              endDate: true,
              venue: true,
              address: true,
              coverImage: true,
              relatedRoute: true,
              relatedExcursion: true,
            },
          }),
      ],
      [
        "product",
        () =>
          p.find({
            ...common,
            collection: "products",
            where: catalogProductsWhere(),
            select: {
              ...withSeo,
              shortDescription: true,
              stockStatus: true,
              gallery: true,
              maker: true,
              relatedArticle: true,
              relatedArticles: true,
              relatedRoutes: true,
              relatedRoute: true,
              relatedPhotos: true,
              relatedArPostcard: true,
            },
          }),
      ],
      [
        "maker",
        () =>
          p.find({
            ...common,
            collection: "makers",
            where: MAKER_PUBLISHED_WHERE,
            select: {
              ...withSeo,
              shortDescription: true,
              placementStatus: true,
              craftType: true,
              district: true,
              avatar: true,
              coverImage: true,
            },
          }),
      ],
      [
        "ar_postcard",
        () =>
          p.find({
            ...common,
            collection: "ar-postcards",
            where: PUBLISHED_STATUS_WHERE,
            select: {
              ...withSeo,
              shortDescription: true,
              isDiscontinued: true,
              place: true,
              street: true,
              coverImage: true,
              postcardImage: true,
              animationPosterImage: true,
              relatedProduct: true,
              relatedPhoto: true,
              relatedRoute: true,
              relatedMaterial: true,
            },
          }),
      ],
      [
        "guide",
        () =>
          p.find({
            ...common,
            limit: 20,
            sort: "order",
            collection: "guides",
            where: { isActive: { equals: true } },
            select: {
              id: true,
              slug: true,
              name: true,
              isActive: true,
              bio: true,
              photo: true,
              routes: true,
            },
          }),
      ],
      [
        "service",
        () =>
          p.find({
            ...common,
            collection: "business-services",
            where: PUBLISHED_STATUS_WHERE,
            select: { ...title, businessServiceId: true, description: true },
          }),
      ],
      // Places are staff-managed and have no publish flag. Reuse the canonical, owner-selected public list.
      ["place", async () => ({ docs: await publicPlaces() })],
      // Staff-managed rows: same three explicitly published keys as /passport, depth zero; no raw partner, CRM or preview data.
      [
        "passport",
        () =>
          p.find({
            ...common,
            overrideAccess: true,
            collection: "passport-pages",
            limit: 3,
            where: {
              and: [
                PUBLISHED_STATUS_WHERE,
                { key: { in: ["project", "adult", "child"] } },
              ],
            },
            select: {
              id: true,
              key: true,
              status: true,
              title: true,
              summary: true,
              places: true,
              articles: true,
              routes: true,
            },
          }),
      ],
    ];
    for (let i = 0; i < jobs.length; i += 3) {
      const batch = await Promise.all(
        jobs.slice(i, i + 3).map(async ([kind, read]) => {
          try {
            const data = await read();
            if (data.docs.length > LIMIT || data.hasNextPage) limited = true;
            let rows = data.docs.slice(0, LIMIT).map((d) => ({ ...d }) as Row);
            if (kind === "service")
              rows = rows.filter((r) =>
                availableServices.has(String(r.businessServiceId)),
              );
            return { kind, rows };
          } catch {
            failed = true;
            return { kind, rows: [] };
          }
        }),
      );
      feeds.push(...batch);
    }
    // Read relation IDs first: no article/photo submitter, private relation body or unpublished target is populated.
    // Hydrate only public media signals needed by the existing content-readiness/permission checks.
    const requested = [
      ...new Set(feeds.flatMap((f) => f.rows.flatMap(readinessMediaIds))),
    ];
    const media = new Map<
      number,
      NonNullable<ReturnType<typeof publicMediaSignal>>
    >();
    for (let i = 0; i < requested.length; i += 200) {
      const batch = requested.slice(i, i + 200);
      const r = await p.find({
        collection: "media",
        depth: 0,
        limit: batch.length,
        pagination: false,
        overrideAccess: false,
        where: {
          and: [{ id: { in: batch } }, { visibility: { equals: "public" } }],
        },
        select: {
          id: true,
          visibility: true,
          alt: true,
          url: true,
          filename: true,
        },
      });
      for (const doc of r.docs) {
        const m = publicMediaSignal(doc);
        if (m) media.set(m.id, m);
      }
    }
    for (const f of feeds)
      f.rows = f.rows.flatMap((raw) => {
        const projected = withPublicMedia(raw, media);
        return projected ? [projected] : [];
      });
    const partnerFeed = await readPartnerSearchFeed(getPublishedPartnersForSearch);
    limited ||= partnerFeed.limited;
    failed ||= partnerFeed.failed;
    return { entries: buildCatalog(feeds, partnerFeed.partners), limited, failed };
  } catch {
    return { entries: buildCatalog([]), limited: false, failed: true };
  }
});
