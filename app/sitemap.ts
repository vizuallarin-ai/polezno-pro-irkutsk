import { getPublicPress } from "@/lib/public-press";
import { completePublicPlaces, publicPlaces } from "@/lib/discovery";
import type { MetadataRoute } from "next";
import { DEMO_EXPLORE_MATERIALS } from "@/lib/data/explore-materials";
import { EXPLORE_CATEGORIES } from "@/lib/explore-constants";
import { CITY_STORIES_PATH, isCityStorySlug } from "@/lib/city-stories";
import { getRoutesForMap } from "@/lib/routes";
import { getSiteUrl } from "@/lib/site-url";
import {
  ARTICLE_PUBLISHED_WHERE,
  AR_POSTCARD_PUBLISHED_WHERE,
  MAKER_PUBLISHED_WHERE,
  PHOTO_PUBLISHED_WHERE,
  PUBLISHED_STATUS_WHERE,
} from "@/lib/cms-filters";
import {
  commercialInputFromDoc,
  isSitemapEligible,
  type CommercialKind,
} from "@/lib/content-readiness";
import {
  hasCompletePublishedPassportSet,
  logSitemapCmsError,
} from "@/lib/sitemap-contract";

const BASE_URL = getSiteUrl();

// CMS publication changes after deploy; do not freeze this route at build time.
export const dynamic = "force-dynamic";

type SitemapEntry = MetadataRoute.Sitemap[number];

function eligibleDoc(
  kind: Extract<
    CommercialKind,
    | "article"
    | "event"
    | "product"
    | "maker"
    | "route"
    | "excursion"
    | "photo"
    | "ar_postcard"
  >,
  doc: object
): boolean {
  return isSitemapEligible(commercialInputFromDoc(kind, doc));
}

function entry(
  path: string,
  opts?: {
    lastModified?: Date | string | null;
    changeFrequency?: SitemapEntry["changeFrequency"];
    priority?: number;
  }
): SitemapEntry {
  const lastModified =
    opts?.lastModified != null && opts.lastModified !== ""
      ? new Date(opts.lastModified)
      : undefined;

  return {
    url: path === "/" ? BASE_URL : `${BASE_URL}${path}`,
    ...(lastModified && !Number.isNaN(lastModified.getTime())
      ? { lastModified }
      : {}),
    ...(opts?.changeFrequency ? { changeFrequency: opts.changeFrequency } : {}),
    ...(opts?.priority != null ? { priority: opts.priority } : {}),
  };
}

type CmsSitemapResult = {
  urls: SitemapEntry[];
  publishedTopics: string[];
  counts: {
    articles: number;
    cityStories: boolean;
    events: number;
    products: number;
    makers: number;
    routes: number;
    excursions: number;
    photos: number;
    arPostcards: number;
    passportReady: boolean;
  };
};

async function getCmsSitemap(): Promise<CmsSitemapResult> {
  const empty: CmsSitemapResult = {
    urls: [],
    publishedTopics: [],
    counts: {
      articles: 0,
      cityStories: false,
      events: 0,
      products: 0,
      makers: 0,
      routes: 0,
      excursions: 0,
      photos: 0,
      arPostcards: 0,
      passportReady: false,
    },
  };

  if (!process.env.DATABASE_URL) return empty;

  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();

    const [
      articles,
      events,
      products,
      makersRes,
      routesRes,
      excursionsRes,
      photosRes,
      arPostcardsRes,
      passportPagesRes,
    ] = await Promise.all([
      payload.find({
        collection: "articles",
        where: ARTICLE_PUBLISHED_WHERE,
        limit: 1000,
        depth: 0,
      }),
      payload.find({
        collection: "events",
        where: PUBLISHED_STATUS_WHERE,
        limit: 1000,
        depth: 0,
      }),
      payload.find({
        collection: "products",
        where: PUBLISHED_STATUS_WHERE,
        limit: 1000,
        depth: 1,
      }),
      payload.find({
        collection: "makers",
        where: MAKER_PUBLISHED_WHERE,
        limit: 1000,
        depth: 0,
      }),
      payload.find({
        collection: "routes",
        where: PUBLISHED_STATUS_WHERE,
        limit: 1000,
        depth: 0,
      }),
      payload.find({
        collection: "excursions",
        where: PUBLISHED_STATUS_WHERE,
        limit: 1000,
        depth: 0,
      }),
      payload.find({
        collection: "photos",
        where: PHOTO_PUBLISHED_WHERE,
        limit: 1000,
        depth: 1,
      }),
      payload.find({
        collection: "ar-postcards",
        where: AR_POSTCARD_PUBLISHED_WHERE,
        limit: 1000,
        depth: 1,
      }),
      payload.find({
        collection: "passport-pages",
        where: { status: { equals: "published" } },
        draft: false,
        limit: 10,
        depth: 0,
      }),
    ]);

    const articleDocs = articles.docs.filter((a) =>
      eligibleDoc("article", a)
    );
    const eventDocs = events.docs.filter((e) =>
      eligibleDoc("event", e)
    );
    const productDocs = products.docs.filter((p) =>
      eligibleDoc("product", p)
    );
    const makerDocs = makersRes.docs.filter((m) =>
      eligibleDoc("maker", m)
    );
    const routeDocs = routesRes.docs.filter((r) =>
      eligibleDoc("route", r)
    );
    const excursionDocs = excursionsRes.docs.filter((e) =>
      eligibleDoc("excursion", e)
    );
    const photoDocs = photosRes.docs.filter((p) => {
      if (!eligibleDoc("photo", p)) return false;
      const raw = p;
      const description =
        typeof raw.description === "string" ? raw.description.trim() : "";
      // Thin image-only photo pages stay out of the sitemap.
      return description.length > 0;
    });
    const arDocs = arPostcardsRes.docs.filter((p) =>
      eligibleDoc("ar_postcard", p)
    );

    const urls: SitemapEntry[] = [
      ...articleDocs.map((a) =>
        entry(`/explore/${a.slug}`, {
          lastModified: a.updatedAt ? String(a.updatedAt) : null,
          changeFrequency: "weekly",
          priority: 0.7,
        })
      ),
      ...eventDocs.map((e) =>
        entry(`/events/${e.slug}`, {
          lastModified: e.updatedAt ? String(e.updatedAt) : null,
          changeFrequency: "weekly",
          priority: 0.6,
        })
      ),
      ...productDocs.map((p) =>
        entry(`/souvenirs/${p.slug}`, {
          lastModified: p.updatedAt ? String(p.updatedAt) : null,
          changeFrequency: "monthly",
          priority: 0.6,
        })
      ),
      ...makerDocs.map((m) =>
        entry(`/souvenirs/makers/${m.slug}`, {
          lastModified: m.updatedAt ? String(m.updatedAt) : null,
          changeFrequency: "monthly",
          priority: 0.55,
        })
      ),
      ...routeDocs.map((r) =>
        entry(`/map/${r.slug}`, {
          lastModified: r.updatedAt ? String(r.updatedAt) : null,
          changeFrequency: "monthly",
          priority: 0.85,
        })
      ),
      ...excursionDocs.map((e) =>
        entry(`/excursions/${e.slug}`, {
          lastModified: e.updatedAt ? String(e.updatedAt) : null,
          changeFrequency: "weekly",
          priority: 0.75,
        })
      ),
      ...photoDocs.map((p) =>
        entry(`/explore/photos/${p.slug}`, {
          lastModified: p.updatedAt ? String(p.updatedAt) : null,
          changeFrequency: "monthly",
          priority: 0.55,
        })
      ),
      ...arDocs.map((p) =>
        entry(`/ar-postcards/${p.slug}`, {
          lastModified: p.updatedAt ? String(p.updatedAt) : null,
          changeFrequency: "monthly",
          priority: 0.6,
        })
      ),
    ];

    return {
      urls,
      publishedTopics: [...new Set(articleDocs.map(article => String(article.category || "")))],
      counts: {
        articles: articleDocs.length,
        cityStories: articleDocs.some(a => isCityStorySlug(a.slug)),
        events: eventDocs.length,
        products: productDocs.length,
        makers: makerDocs.length,
        routes: routeDocs.length,
        excursions: excursionDocs.length,
        photos: photoDocs.length,
        arPostcards: arDocs.length,
        passportReady: hasCompletePublishedPassportSet(passportPagesRes.docs),
      },
    };
  } catch (error) {
    logSitemapCmsError(error);
    return empty;
  }
}

/** Track index readiness separately. Preserve the pre-existing per-place sitemap
 * projection even if a stale native selection prevents a complete directory. */
async function getPlaceSitemap() {
  if (!process.env.DATABASE_URL) return { places: [], directoryReady: false };
  try {
    const places = await completePublicPlaces();
    return { places, directoryReady: places.length > 0 };
  } catch (error) {
    logSitemapCmsError(error);
    return { places: await publicPlaces().catch(logSitemapCmsError), directoryReady: false };
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cms, { places, directoryReady }, press] = await Promise.all([getCmsSitemap(), getPlaceSitemap(), getPublicPress()]);

  const coreStatic: SitemapEntry[] = [
    entry("/", { changeFrequency: "daily", priority: 1.0 }),
    entry("/map", { changeFrequency: "weekly", priority: 0.9 }),
    entry("/explore", { changeFrequency: "daily", priority: 0.9 }),
    entry("/about", { changeFrequency: "monthly", priority: 0.7 }),
    entry("/business", { changeFrequency: "monthly", priority: 0.9 }),
    entry("/contact", { changeFrequency: "monthly", priority: 0.7 }),
    entry("/discover/guest"),
    entry("/discover/local"),
    ...(places ?? []).map(place => entry(`/places/${encodeURIComponent(place.slug)}`)),
    entry("/privacy", { changeFrequency: "yearly", priority: 0.3 }),
  ];

  const activeTopics = new Set(process.env.DATABASE_URL ? cms.publishedTopics : DEMO_EXPLORE_MATERIALS.map(article => article.category));
  const exploreCategoryUrls = EXPLORE_CATEGORIES.filter(cat => activeTopics.has(cat.slug)).map((cat) =>
    entry(`/explore/${cat.slug}`, {
      changeFrequency: "weekly",
      priority: 0.75,
    })
  );

  /** Empty CMS shelves stay reachable but out of the sitemap until they have content. */
  const conditionalSections: SitemapEntry[] = press.items.length ? [entry("/press", {changeFrequency:"weekly",priority:0.65})] : [];
  if (directoryReady) {
    conditionalSections.push(entry("/places", { changeFrequency: "weekly", priority: 0.75 }));
  }
  if (cms.counts.cityStories) {
    conditionalSections.push(entry(CITY_STORIES_PATH, { changeFrequency: "weekly", priority: 0.85 }));
  }
  if (cms.counts.photos > 0) {
    conditionalSections.push(
      entry("/explore/photos", { changeFrequency: "weekly", priority: 0.85 })
    );
  }
  if (cms.counts.events > 0) {
    conditionalSections.push(
      entry("/events", { changeFrequency: "daily", priority: 0.8 })
    );
  }
  if (cms.counts.products > 0 || cms.counts.makers > 0) {
    conditionalSections.push(
      entry("/souvenirs", { changeFrequency: "weekly", priority: 0.8 })
    );
  }
  if (cms.counts.arPostcards > 0) {
    conditionalSections.push(
      entry("/ar-postcards", { changeFrequency: "weekly", priority: 0.75 })
    );
  }
  if (cms.counts.passportReady) {
    conditionalSections.push(
      entry("/passport", { changeFrequency: "weekly", priority: 0.8 })
    );
  }

  if (cms.urls.length > 0 || process.env.DATABASE_URL) {
    const entries = [...coreStatic, ...conditionalSections, ...exploreCategoryUrls, ...cms.urls];
    return [...new Map(entries.map(item => [item.url, item])).values()];
  }

  // Local/dev without DB: demo corpus only (production fail-closed via DATABASE_URL branch above).
  const demoArticleUrls = DEMO_EXPLORE_MATERIALS.map((m) =>
    entry(`/explore/${m.slug}`, { changeFrequency: "weekly", priority: 0.7 })
  );

  const { routes } = await getRoutesForMap();
  const demoRouteUrls = routes.map((r) =>
    entry(`/map/${r.slug}`, { changeFrequency: "monthly", priority: 0.85 })
  );

  return [
    ...coreStatic,
    ...exploreCategoryUrls,
    ...demoArticleUrls,
    ...demoRouteUrls,
  ];
}
