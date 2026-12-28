import { passportGallery } from "@/lib/passport-gallery";
import { publishedPassportMedia, type PassportMedia } from "@/lib/passport-media";
import { getPayloadClient } from "@/lib/payload";
import { publicMediaCreditUrl } from "@/lib/public-media-credit";
import { projectPublishedPartner } from "@/lib/partner-public-projection";
import type { PassportData, PassportPartner } from "@/components/passport/passport-experience";

type Row = Record<string, unknown>;
const rows = (value: unknown): Row[] => Array.isArray(value) ? value.filter((item): item is Row => Boolean(item) && typeof item === "object") : [];
const text = (value: unknown): string => typeof value === "string" ? value : "";
const object = (value: unknown): Row | null => value && typeof value === "object" ? value as Row : null;
const publicMedia = (value: unknown): Row | null => {
  const media = object(value);
  return media?.visibility === "public" && text(media.url) ? media : null;
};
const mediaUrl = (value: unknown): string => text(publicMedia(value)?.url);
const imageAlt = (media: Row | null, fallback: string): string => text(media?.alt) || fallback;

/** Public server-side selection. The caller never exposes unpublished or private related records. */
export async function getPublishedPassportData(): Promise<PassportData | null> {
  if (!process.env.DATABASE_URL) return null;

  const payload = await getPayloadClient();
  const [pagesResult, partnersResult, categoriesResult, heroResult] = await Promise.all([
    payload.find({ collection: "passport-pages", where: { status: { equals: "published" } }, draft: false, depth: 3, limit: 10, overrideAccess: true }),
    payload.find({ collection: "partners", where: { status: { equals: "published" } }, draft: false, depth: 1, pagination: false, sort: ["order", "name", "id"], overrideAccess: true }),
    payload.find({ collection: "passport-categories", where: { status: { equals: "published" } }, draft: false, depth: 0, limit: 100, overrideAccess: true }),
    payload.find({ collection: "photos", where: { and: [{ isHomeHero: { equals: true } }, { status: { equals: "published" } }, { permissionConfirmed: { equals: true } }, { moderationStatus: { equals: "approved" } }, { category: { not_equals: "people" } }] }, draft: false, depth: 2, limit: 1, overrideAccess: true }),
  ]);
  const pages = rows(pagesResult.docs).filter((page) => page.status === "published");
  const project = pages.find((page) => page.key === "project");
  const adult = pages.find((page) => page.key === "adult");
  const child = pages.find((page) => page.key === "child");
  if (!project || !adult || !child) return null;

  const defaultPhoto = rows(heroResult.docs)[0] || null;
  const defaultPhotoMedia = publicMedia(defaultPhoto?.image);
  const projectHeroMedia = publicMedia(project.heroImage) || defaultPhotoMedia;
  const captionParts = text(projectHeroMedia?.caption).split(" · ");

  const toPage = (page: Row) => {
    const heroMedia = publicMedia(page.heroImage);
    const creditParts = text(heroMedia?.caption).split(" · ");
    const routes = rows(page.routes).filter((route) => route.status === "published").map((route) => ({
      title: text(route.title), slug: text(route.slug), description: text(route.description),
      image: mediaUrl(route.cover) || mediaUrl(route.coverUrl), published: true,
    }));
    const places = rows(page.places).map((place) => {
      const photo = rows(place.photos)[0];
      const placeMedia = publicMedia(photo?.image);
      return {
        id: String(place.id), title: text(place.title), slug: text(place.slug), address: text(place.address),
        image: mediaUrl(placeMedia), imageAlt: imageAlt(placeMedia, `Фотография: ${text(place.title)}`),
      };
    });
    const articles = rows(page.articles).filter((article) => article.status === "published" && article._status === "published").map((article) => {
      const cover = publicMedia(article.coverImage);
      const relatedPlaces = rows(article.relatedPlaces).map((place) => String(place.id));
      return {
        id: String(article.id), title: text(article.title), subtitle: text(article.subtitle), slug: text(article.slug), excerpt: text(article.excerpt),
        placeIds: relatedPlaces, image: mediaUrl(cover), imageAlt: imageAlt(cover, text(article.title)), published: true,
      };
    });
    return {
      gallery: passportGallery(page.gallery), title: text(page.title), summary: text(page.summary), description: text(page.description), rules: text(page.rules),
      hero: mediaUrl(heroMedia), heroAlt: imageAlt(heroMedia, "Городская фотография Иркутска"),
      heroAuthor: creditParts[1] || "", heroSourceUrl: (publicMediaCreditUrl(heroMedia?.sourceReference) || ""), heroLicenseText: creditParts.slice(2).join(" · "),
      purchaseText: text(page.purchaseText), purchaseUrl: text(page.purchaseUrl), routes, places, articles,
    };
  };

  const categoryMap = new Map(rows(categoriesResult.docs).filter(category => category.status === "published").map((category) => [String(category.id), text(category.name)]));
  const partners = rows(partnersResult.docs)
    .map(partner => projectPublishedPartner(partner, categoryMap))
    .filter((partner): partner is PassportPartner => partner !== null);
  // Only the exact public pilot route can produce reciprocal partner links.
  if (partners.length) {
    const { PUBLISHED_STATUS_WHERE } = await import("@/lib/cms-filters");
    const { publicRouteFromRecord } = await import("@/lib/routes");
    const { routePassportBacklinks, R1_PASSPORT_ROUTE } = await import("@/lib/route-passport-stamps");
    const result = await payload.find({ collection: "routes", where: { and: [PUBLISHED_STATUS_WHERE, { id: { equals: Number(R1_PASSPORT_ROUTE.id) } }, { slug: { equals: R1_PASSPORT_ROUTE.slug } }] }, draft: false, overrideAccess: false, depth: 2, limit: 1 });
    const route = publicRouteFromRecord(result.docs[0]);
    if (route) {
      const links = routePassportBacklinks(route, partners);
      for (const partner of partners) {
        const href = links.get(partner.id);
        if (href) { partner.routeHref = href; partner.routeTitle = route.title; }
      }
    }
  }
  const hero = mediaUrl(projectHeroMedia);
  return {
    project: { ...toPage(project), mediaCoverageEnabled: project.mediaCoverageEnabled === true, mediaCoverage: publishedPassportMedia(project.mediaCoverageEnabled === true, rows(project.mediaCoverage) as unknown as PassportMedia[]) }, adult: toPage(adult), child: toPage(child),
    hero, heroAlt: imageAlt(projectHeroMedia, "Городская фотография Иркутска"),
    heroAuthor: captionParts[1] || "", heroSourceUrl: (publicMediaCreditUrl(projectHeroMedia?.sourceReference) || ""), heroLicenseText: captionParts.slice(2).join(" · "),
    partners, categories: rows(categoriesResult.docs).filter((category) => category.status === "published").map((category) => ({ id: String(category.id), name: text(category.name) })),
  };
}

/** Same status-filtered source as the public passport catalogue. */
export async function getPublishedPartners(): Promise<PassportPartner[]> {
  return (await readPublishedPartnerBatch()).partners;
}

/** Bounded, text-only native public DTO feed for site search. Never load private media. */
export async function getPublishedPartnersForSearch(limit: number): Promise<{ partners: PassportPartner[]; limited: boolean }> {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 256) throw new RangeError("Invalid partner search limit");
  return readPublishedPartnerBatch(limit);
}

async function readPublishedPartnerBatch(limit?: number): Promise<{ partners: PassportPartner[]; limited: boolean }> {
  if (!process.env.DATABASE_URL) return { partners: [], limited: false };
  const payload = await getPayloadClient();
  const [partnerResult, categoryResult, pageResult] = await Promise.all([
    limit === undefined
      ? payload.find({ collection: "partners", where: { status: { equals: "published" } }, draft: false, depth: 1, pagination: false, sort: ["order", "name", "id"], overrideAccess: true })
      : payload.find({ collection: "partners", where: { status: { equals: "published" } }, draft: false, depth: 0, pagination: true, limit, sort: ["order", "name", "id"], overrideAccess: true, select: { id: true, status: true, name: true, category: true, description: true, address: true, adult: true, child: true, stampConditions: true, stampLocation: true } }),
    payload.find({ collection: "passport-categories", where: { status: { equals: "published" } }, draft: false, depth: 0, limit: 100, overrideAccess: true }),
    payload.find({ collection: "passport-pages", where: { status: { equals: "published" } }, draft: false, depth: 0, limit: 10, select: { key: true, status: true }, overrideAccess: true }),
  ]);
  const keys = new Set(rows(pageResult.docs).filter(row => row.status === "published").map(row => row.key));
  if (!["project", "adult", "child"].every(key => keys.has(key))) return { partners: [], limited: false };
  const categories = new Map(rows(categoryResult.docs).filter(row => row.status === "published").map(row => [String(row.id), text(row.name)]));
  const limited = limit !== undefined && Boolean(partnerResult.hasNextPage || categoryResult.hasNextPage || partnerResult.docs.length > limit);
  const partnerRows = rows(partnerResult.docs);
  const partners = (limit === undefined ? partnerRows : partnerRows.slice(0, limit)).map(row => projectPublishedPartner(row, categories)).filter((row): row is PassportPartner => row !== null);
  return { partners, limited };
}
