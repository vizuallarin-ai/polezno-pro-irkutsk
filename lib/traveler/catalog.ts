import { isDemoPublicMarker } from "@/lib/content-readiness";
import { completePublicPlaces } from "@/lib/discovery";
import { getPayloadClient } from "@/lib/payload";
import { isReadyRouteDoc } from "@/lib/routes";
import { PUBLISHED_STATUS_WHERE } from "@/lib/cms-filters";
import { assertCompleteCatalogPage, MAX_CATALOG_PER_KIND, parseCatalog, type CatalogItem } from "./guest";

/** Same editorial visibility as place and route pages. Never return demo/fallback data. */
export async function publicTravelerCatalog(): Promise<CatalogItem[]> {
  if (!process.env.DATABASE_URL) throw Error("catalog unavailable");
  const [places, payload] = await Promise.all([
    completePublicPlaces(),
    getPayloadClient(),
  ]);
  const rows: CatalogItem[] = places
    .filter((p) => !isDemoPublicMarker(p.slug) && !isDemoPublicMarker(p.title))
    .map((p) => ({
      kind: "place",
      id: String(p.id),
      title: p.title,
      slug: p.slug,
    }));
  // One bounded query: failure is explicit; a truncated list must never mean "unpublished".
  const limit = MAX_CATALOG_PER_KIND;
  if (places.length > limit) throw Error("public directory too large");
  const result = await payload.find({
    collection: "routes",
    where: PUBLISHED_STATUS_WHERE,
    draft: false,
    overrideAccess: false,
    depth: 1,
    limit,
    sort: "id",
    // Route-specific inputs used by the shared publication policy (including demo signals in media).
    select: {
      title: true,
      slug: true,
      description: true,
      status: true,
      cover: true,
      coverUrl: true,
      seo: true,
    },
  });
  assertCompleteCatalogPage(result.docs.length, result.totalDocs, result.hasNextPage, limit);
  for (const doc of result.docs) {
    if (isReadyRouteDoc(doc))
      rows.push({
        kind: "route",
        id: String(doc.id),
        title: doc.title,
        slug: doc.slug,
      });
  }
  return parseCatalog(rows);
}
