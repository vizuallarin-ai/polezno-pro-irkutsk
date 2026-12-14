import { ARTICLE_PUBLISHED_WHERE } from "@/lib/cms-filters";
import type { Route } from "@/lib/data/routes";
import type { ExploreMaterialView } from "@/lib/explore";
import { getExploreMaterialsByCategory } from "@/lib/explore";
import { getRoutesForMap } from "@/lib/routes";
import { BUSINESS_DIRECTIONS, type BusinessDirection } from "@/lib/business-constants";
import { formatPublicTextFields } from "@/lib/typography/russian";

export async function getCorporateRoutes(limit = 4): Promise<Route[]> {
  const { routes } = await getRoutesForMap();
  const corporate = routes.filter((r) => r.isCorporateAvailable);
  return corporate.slice(0, limit);
}

export async function getBusinessArticles(
  limit = 3
): Promise<ExploreMaterialView[]> {
  const articles = await getExploreMaterialsByCategory("business");
  return articles.slice(0, limit);
}

export async function getBusinessPageData(options: { draft?: boolean; previewSlug?: string } = {}) {
  let businessDirections = BUSINESS_DIRECTIONS;
  if (process.env.DATABASE_URL) {
    try {
      const { getPayloadClient } = await import("@/lib/payload");
      const payload = await getPayloadClient();
      const records = await payload.find({
        collection: "business-services",
        where: options.draft && options.previewSlug
          ? { slug: { equals: options.previewSlug } }
          : { status: { equals: "published" } },
        draft: Boolean(options.draft),
        limit: 20,
        depth: 0,
      });
      const byId = new Map(records.docs.map((doc) => [String(doc.businessServiceId), doc]));
      if (byId.size > 0) {
        businessDirections = BUSINESS_DIRECTIONS.map((fallback) => {
          const doc = byId.get(fallback.id);
          if (!doc) return fallback;
          const lines = (value: unknown) => typeof value === "string" ? value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : [];
          return {
            ...fallback,
            slug: String(doc.slug || fallback.slug),
            number: String(doc.number || fallback.number),
            title: String(doc.title || fallback.title),
            subtitle: String(doc.subtitle || ""),
            description: String(doc.description || ""),
            conditions: String(doc.conditions || "Условия по запросу."),
            tags: lines(doc.tagsText),
            examples: lines(doc.examplesText),
          } satisfies BusinessDirection;
        });
      }
    } catch {
      // CMS availability does not prevent viewing the established B2B copy.
    }
  }
  const [corporateRoutes, businessArticles] = await Promise.all([
    getCorporateRoutes(4),
    getBusinessArticles(3),
  ]);

  return {
    corporateRoutes,
    businessArticles,
    businessDirections: formatPublicTextFields(businessDirections),
  };
}

export async function getBusinessArticleCount(): Promise<number> {
  if (!process.env.DATABASE_URL) {
    const articles = await getExploreMaterialsByCategory("business");
    return articles.length;
  }

  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const result = await payload.find({
      collection: "articles",
      where: {
        and: [
          { category: { equals: "business" } },
          ARTICLE_PUBLISHED_WHERE,
        ],
      },
      limit: 1,
    });
    return result.totalDocs;
  } catch {
    const articles = await getExploreMaterialsByCategory("business");
    return articles.length;
  }
}
