import { mediaEditorialCrop, type EditorialCrop } from "./editorial-crop";
import { cache } from "react";
import { collectCompleteCityStories } from "@/lib/city-stories";
import { ARTICLE_PUBLISHED_WHERE } from "@/lib/cms-filters";
import { formatPublicTextFields } from "@/lib/typography/russian";
import {
  commercialInputFromDoc,
  isPublicPublishedReady,
} from "@/lib/content-readiness";
import { allowDemoFallback } from "@/lib/demo-fallback";
import {
  DEMO_EXPLORE_MATERIALS,
  getDemoExploreMaterial,
  getDemoExploreMaterialsByCategory,
  getFeaturedDemoMaterials,
  type ExploreMaterial,
} from "@/lib/data/explore-materials";
import { getDemoRouteBySlug } from "@/lib/data/routes";
import { EXPLORE_CATEGORIES, isExploreCategorySlug } from "@/lib/explore-constants";
import type { UserWithRole } from "@/payload/roles";

export type ExploreMaterialView = ExploreMaterial & {
  source: "cms" | "demo";
  editorialCrop?: EditorialCrop;
  coverMediaId?: string | null;
  updatedAt?: string;
  relatedRoute?: {
    slug: string;
    title: string;
    description?: string;
    coverImage?: { url?: string; alt?: string };
  } | null;
  relatedExcursionSlug?: string | null;
  ctaText?: string | null;
  ctaLink?: string | null;
};

type CmsArticleDoc = {
  id: string | number;
  slug: string;
  title: string;
  subtitle?: string | null;
  excerpt?: string | null;
  category: string;
  content?: unknown;
  coverImage?: { id?: number | string; url?: string; alt?: string } | null;
  coverUrl?: string | null;
  coverMediaId?: string | null;
  readTime?: number | null;
  isHiddenGem?: boolean | null;
  isFeatured?: boolean | null;
  author?: string | null;
  authorName?: string | null;
  publishedAt?: string | null;
  updatedAt?: string;
  relatedRoute?:
    | { slug: string; title: string; description?: string; coverImage?: { url?: string; alt?: string } }
    | string
    | number
    | null;
  relatedExcursion?:
    | { slug: string }
    | string
    | number
    | null;
  ctaText?: string | null;
  ctaLink?: string | null;
  seo?: { title?: string; description?: string } | null;
};

async function getPayloadSafe() {
  if (!process.env.DATABASE_URL) return null;
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    return await getPayloadClient();
  } catch {
    return null;
  }
}

function coverFromDoc(doc: {
  coverImage?: { url?: string } | null;
  coverUrl?: string | null;
}): string | null {
  if (doc.coverImage?.url) return String(doc.coverImage.url);
  if (doc.coverUrl) return String(doc.coverUrl);
  return null;
}

function isReadyCmsArticle(doc: CmsArticleDoc): boolean {
  return isPublicPublishedReady(
    commercialInputFromDoc("article", doc as unknown as Record<string, unknown>)
  );
}

function mapCmsDoc(doc: CmsArticleDoc, allowDraft = false): ExploreMaterialView | null {
  if (!allowDraft && !isReadyCmsArticle(doc)) return null;

  const relatedRoute =
    doc.relatedRoute && typeof doc.relatedRoute === "object" && "slug" in doc.relatedRoute &&
    isPublicPublishedReady(commercialInputFromDoc("route", doc.relatedRoute))
      ? {
          slug: doc.relatedRoute.slug,
          title: doc.relatedRoute.title,
          description: doc.relatedRoute.description,
          coverImage: doc.relatedRoute.coverImage,
        }
      : null;

  const relatedExcursionSlug =
    doc.relatedExcursion &&
    typeof doc.relatedExcursion === "object" &&
    "slug" in doc.relatedExcursion &&
    isPublicPublishedReady(commercialInputFromDoc("excursion", doc.relatedExcursion))
      ? String(doc.relatedExcursion.slug)
      : null;

  return formatPublicTextFields({
    id: String(doc.id),
    slug: String(doc.slug),
    title: String(doc.title),
    subtitle: doc.subtitle?.trim() || undefined,
    excerpt: String(doc.excerpt || ""),
    category: String(doc.category),
    content: (doc.content || null) as ExploreMaterial["content"],
    coverUrl: coverFromDoc(doc),
    editorialCrop: mediaEditorialCrop(doc.coverImage),
    coverMediaId: doc.coverImage?.id != null ? String(doc.coverImage.id) : null,
    readTime: doc.readTime != null ? Number(doc.readTime) : undefined,
    isFeatured: Boolean(doc.isFeatured),
    isHiddenGem: Boolean(doc.isHiddenGem),
    authorName: doc.authorName
      ? String(doc.authorName)
      : doc.author
        ? String(doc.author)
        : undefined,
    publishedAt: doc.publishedAt ? String(doc.publishedAt) : undefined,
    updatedAt: doc.updatedAt ? String(doc.updatedAt) : undefined,
    seoTitle: doc.seo?.title ? String(doc.seo.title) : undefined,
    seoDescription: doc.seo?.description ? String(doc.seo.description) : undefined,
    source: "cms",
    relatedRoute,
    relatedExcursionSlug,
    ctaText: doc.ctaText ? String(doc.ctaText) : null,
    ctaLink: doc.ctaLink ? String(doc.ctaLink) : null,
  });
}

export async function getExploreMaterialForStaffPreview(
  slug: string,
  user: UserWithRole
): Promise<ExploreMaterialView | null> {
  const payload = await getPayloadSafe();
  if (!payload) return null;

  const result = await payload.find({
    collection: "articles",
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
    draft: true,
    overrideAccess: false,
    user,
  });
  const doc = result.docs[0] as CmsArticleDoc | undefined;
  return doc ? mapCmsDoc(doc, true) : null;
}

function mapDemoMaterial(m: ExploreMaterial): ExploreMaterialView {
  const route = m.relatedRouteSlug
    ? getDemoRouteBySlug(m.relatedRouteSlug)
    : undefined;

  return {
    ...m,
    source: "demo",
    relatedRoute: route
      ? {
          slug: route.slug,
          title: route.title,
          description: route.description,
          coverImage: route.coverImage
            ? { url: route.coverImage, alt: route.title }
            : undefined,
        }
      : null,
  };
}

// Request-scoped only: metadata and page share the same published query.
export const getExploreMaterial = cache(async function getExploreMaterial(
  slug: string
): Promise<ExploreMaterialView | null> {
  if (isExploreCategorySlug(slug)) return null;

  const payload = await getPayloadSafe();
  if (payload) {
    try {
      const result = await payload.find({
        collection: "articles",
        where: {
          and: [{ slug: { equals: slug } }, ARTICLE_PUBLISHED_WHERE],
        },
        limit: 1,
        depth: 2,
      });
      const doc = result.docs[0] as CmsArticleDoc | undefined;
      if (doc) {
        const mapped = mapCmsDoc(doc);
        if (mapped) return mapped;
      }
    } catch {
      /* fallback below */
    }
  }

  if (!allowDemoFallback()) return null;

  const demo = getDemoExploreMaterial(slug);
  return demo ? mapDemoMaterial(demo) : null;
});

/** Native traveler reads are public-only and fail closed. No demo fallback,
 * draft mode, or swallowing a database failure as a missing article. */
export async function readPublicExploreMaterial(payload: import("payload").Payload,slug:string):Promise<ExploreMaterialView|null>{
  const {isValidSlug}=await import("@/lib/slug");
  if(!isValidSlug(slug)||isExploreCategorySlug(slug))return null;
  const result=await payload.find({
    collection:"articles",
    where:{and:[{slug:{equals:slug}},ARTICLE_PUBLISHED_WHERE]},
    draft:false,overrideAccess:false,limit:2,depth:2,
  });
  const {assertCompleteCatalogPage}=await import("@/lib/traveler/guest");
  assertCompleteCatalogPage(result.docs.length,result.totalDocs,result.hasNextPage,2);
  if(result.docs.length>1)throw Error("ambiguous article");
  const raw=result.docs[0];
  if(!raw||raw.slug!==slug||raw.status!=="published"||raw._status!=="published")return null;
  const {projectNativeArticleCard}=await import("@/lib/article-card-presentation");
  const card=projectNativeArticleCard(raw as unknown as Record<string,unknown>);
  if(!card)return null;
  const article=mapCmsDoc(raw as unknown as CmsArticleDoc);
  return article?{...article,coverUrl:card.coverUrl,coverMediaId:card.coverMediaId}:null;
}

export const getExploreMaterialsByCategory = cache(async function getExploreMaterialsByCategory(
  category: string
): Promise<ExploreMaterialView[]> {
  const payload = await getPayloadSafe();
  const merged: ExploreMaterialView[] = [];
  const seen = new Set<string>();

  if (payload) {
    try {
      const result = await payload.find({
        collection: "articles",
        where: {
          and: [{ category: { equals: category } }, ARTICLE_PUBLISHED_WHERE],
        },
        limit: 50,
        sort: "-publishedAt",
        depth: 1,
      });
      for (const doc of result.docs as CmsArticleDoc[]) {
        const mapped = mapCmsDoc(doc);
        if (!mapped) continue;
        seen.add(mapped.slug);
        merged.push(mapped);
      }
    } catch {
      /* merge with demo */
    }
  }

  if (allowDemoFallback()) {
    for (const demo of getDemoExploreMaterialsByCategory(category)) {
      if (!seen.has(demo.slug)) {
        merged.push(mapDemoMaterial(demo));
      }
    }
  }

  return merged;
});

/** Native public catalogue: complete, explicitly publication-filtered, never demo. */
export const getPublishedCityStories = cache(async function getPublishedCityStories(): Promise<ExploreMaterialView[]> {
  const payload = await getPayloadSafe();
  if (!payload) throw Error("Story catalogue unavailable");
  return collectCompleteCityStories<CmsArticleDoc, ExploreMaterialView>(async (page, limit) => {
    const result = await payload.find({
      collection: "articles", where: ARTICLE_PUBLISHED_WHERE,
      draft: false, overrideAccess: false, limit, page, sort: "id", depth: 1,
    });
    return { docs: result.docs as CmsArticleDoc[], totalDocs: result.totalDocs, hasNextPage: result.hasNextPage, page: result.page };
  }, mapCmsDoc);
});

export async function getFeaturedExploreMaterials(
  limit = 6
): Promise<ExploreMaterialView[]> {
  const payload = await getPayloadSafe();
  const merged: ExploreMaterialView[] = [];
  const seen = new Set<string>();

  if (payload) {
    try {
      const featured = await payload.find({
        collection: "articles",
        where: {
          and: [ARTICLE_PUBLISHED_WHERE, { isFeatured: { equals: true } }],
        },
        limit,
        sort: "-publishedAt",
        depth: 1,
      });

      const pool =
        featured.docs.length > 0
          ? featured.docs
          : (
              await payload.find({
                collection: "articles",
                where: ARTICLE_PUBLISHED_WHERE,
                limit,
                sort: "-publishedAt",
                depth: 1,
              })
            ).docs;

      for (const doc of pool as CmsArticleDoc[]) {
        const mapped = mapCmsDoc(doc);
        if (!mapped) continue;
        if (!seen.has(mapped.slug)) {
          seen.add(mapped.slug);
          merged.push(mapped);
        }
      }
    } catch {
      /* merge with demo */
    }
  }

  if (allowDemoFallback()) {
    for (const demo of getFeaturedDemoMaterials(limit)) {
      if (!seen.has(demo.slug) && merged.length < limit) {
        seen.add(demo.slug);
        merged.push(mapDemoMaterial(demo));
      }
    }
  }

  return merged.slice(0, limit);
}

/**
 * Related reading for article footers.
 * Only recommend other materials in the same category.
 */
export async function getSimilarExploreMaterials(
  slug: string,
  category: string,
  limit = 3
): Promise<ExploreMaterialView[]> {
  const inCategory = (await getExploreMaterialsByCategory(category)).filter(
    (m) => m.slug !== slug
  );
  const filled = Array.from(new Map(inCategory.map(item => [item.slug, item])).values());
  return filled.slice(0, limit);
}

/**
 * SSG params for /explore/[slug]: category hubs + published-ready articles
 * (demo slugs only when allowDemoFallback).
 */
export async function getPublishedExploreStaticParams(): Promise<
  Array<{ slug: string }>
> {
  const slugs = new Set<string>(EXPLORE_CATEGORIES.map((c) => c.slug));

  const payload = await getPayloadSafe();
  if (payload) {
    try {
      const result = await payload.find({
        collection: "articles",
        where: ARTICLE_PUBLISHED_WHERE,
        limit: 1000,
        depth: 0,
      });
      for (const doc of result.docs as CmsArticleDoc[]) {
        if (!isReadyCmsArticle(doc)) continue;
        if (doc.slug) slugs.add(String(doc.slug));
      }
    } catch {
      /* categories still SSG */
    }
  } else if (allowDemoFallback()) {
    for (const m of DEMO_EXPLORE_MATERIALS) {
      slugs.add(m.slug);
    }
  }

  return [...slugs].map((slug) => ({ slug }));
}
