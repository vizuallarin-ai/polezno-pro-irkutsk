import type { Where } from "payload";
import { cache } from "react";
import { PHOTO_PUBLISHED_WHERE } from "@/lib/cms-filters";
import { isPublicPublishedReady } from "@/lib/content-readiness";
import { DEMO_PHOTOS } from "@/lib/data/photos";
import { allowDemoFallback } from "@/lib/demo-fallback";
import type { PhotoDoc } from "@/lib/photo-adapter";
import { projectNativePhoto } from "@/lib/photo-native-projection.server";
import { exactNativeCardPhoto, allowsNativeCardCover } from "@/lib/card-photo-framing";
import type { PhotoFilters, PublicPhoto } from "@/types/photos";

async function getPayloadSafe() {
  if (!process.env.DATABASE_URL) return null;
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    return await getPayloadClient();
  } catch {
    return null;
  }
}

function isReadyPhoto(p: PublicPhoto): boolean {
  return isPublicPublishedReady({
    kind: "photo",
    status: "published",
    title: p.title,
    slug: p.slug,
    moderationStatus: "approved",
    altTexts: [p.imageAlt],
    mediaUrls: [p.imageUrl, p.thumbnailUrl],
  });
}

export function applyClientFilters(photos: PublicPhoto[], filters?: PhotoFilters): PublicPhoto[] {
  let result = photos;
  if (filters?.category && filters.category !== "all") {
    result = result.filter((p) => p.category === filters.category);
  }
  if (filters?.photoType && filters.photoType !== "all") {
    if (filters.photoType === "old") {
      result = result.filter((p) => p.photoType === "old" || p.category === "old-irkutsk");
    } else if (filters.photoType === "modern") {
      result = result.filter(
        (p) => p.photoType === "modern" || p.category === "modern-irkutsk"
      );
    }
  }
  if (filters?.year) {
    result = result.filter((p) => p.year === filters.year);
  }
  if (filters?.street?.trim()) {
    const q = filters.street.trim().toLowerCase();
    result = result.filter(
      (p) =>
        p.street?.toLowerCase().includes(q) ||
        p.place?.toLowerCase().includes(q)
    );
  }
  if (filters?.author?.trim()) {
    const q = filters.author.trim().toLowerCase();
    result = result.filter((p) => p.authorName?.toLowerCase().includes(q));
  }
  return result;
}

function buildWhere(filters?: PhotoFilters): Where {
  const clauses: Where[] = [PHOTO_PUBLISHED_WHERE];
  if (filters?.category && filters.category !== "all") {
    clauses.push({ category: { equals: filters.category } });
  }
  if (filters?.photoType === "old") {
    clauses.push({
      or: [
        { photoType: { equals: "old" } },
        { category: { equals: "old-irkutsk" } },
      ],
    });
  }
  if (filters?.photoType === "modern") {
    clauses.push({
      or: [
        { photoType: { equals: "modern" } },
        { category: { equals: "modern-irkutsk" } },
      ],
    });
  }
  if (filters?.year) {
    clauses.push({ year: { equals: filters.year } });
  }
  if (filters?.street?.trim()) {
    clauses.push({
      or: [
        { street: { contains: filters.street.trim() } },
        { place: { contains: filters.street.trim() } },
      ],
    });
  }
  if (filters?.author?.trim()) {
    clauses.push({ authorName: { contains: filters.author.trim() } });
  }
  return clauses.length === 1 ? clauses[0] : { and: clauses };
}

export async function getPublishedPhotos(
  filters?: PhotoFilters,
  options?: { limit?: number }
): Promise<PublicPhoto[]> {
  const limit = options?.limit ?? 200;
  const payload = await getPayloadSafe();
  if (!payload) {
    return allowDemoFallback()
      ? applyClientFilters(DEMO_PHOTOS, filters).slice(0, limit)
      : [];
  }

  try {
    const res = await payload.find({
      collection: "photos",
      where: buildWhere(filters),
      sort: "-publishedAt",
      limit,
      depth: 2,
    });

    const photos = res.docs
      .map((doc) => projectNativePhoto(doc as PhotoDoc))
      .filter(isReadyPhoto);
    if (photos.length > 0) return photos;
    return allowDemoFallback()
      ? applyClientFilters(DEMO_PHOTOS, filters).slice(0, limit)
      : [];
  } catch {
    return allowDemoFallback()
      ? applyClientFilters(DEMO_PHOTOS, filters).slice(0, limit)
      : [];
  }
}

export async function getPhotoBySlug(slug: string): Promise<PublicPhoto | null> {
  const payload = await getPayloadSafe();
  if (!payload) {
    return allowDemoFallback()
      ? (DEMO_PHOTOS.find((p) => p.slug === slug) ?? null)
      : null;
  }

  try {
    const res = await payload.find({
      collection: "photos",
      where: {
        and: [PHOTO_PUBLISHED_WHERE, { slug: { equals: slug } }],
      },
      limit: 1,
      depth: 2,
    });
    const doc = res.docs[0];
    if (!doc) {
      return allowDemoFallback()
        ? (DEMO_PHOTOS.find((p) => p.slug === slug) ?? null)
        : null;
    }
    const mapped = projectNativePhoto(doc as PhotoDoc);
    return isReadyPhoto(mapped) ? mapped : null;
  } catch {
    return allowDemoFallback()
      ? (DEMO_PHOTOS.find((p) => p.slug === slug) ?? null)
      : null;
  }
}

export const getHomeHeroPhoto = cache(async (): Promise<PublicPhoto | null> => {
  const payload = await getPayloadSafe();
  if (!payload) return allowDemoFallback() ? DEMO_PHOTOS[0] ?? null : null;
  try {
    const result = await payload.find({
      collection: "photos",
      where: { and: [PHOTO_PUBLISHED_WHERE, { isHomeHero: { equals: true } }, { category: { not_equals: "people" } }] },
      sort: "slug",
      limit: 1,
      depth: 2,
    });
    const hero = result.docs.map((doc) => projectNativePhoto(doc as PhotoDoc)).find(isReadyPhoto);
    return hero ?? (allowDemoFallback() ? DEMO_PHOTOS[0] ?? null : null);
  } catch {
    return allowDemoFallback() ? DEMO_PHOTOS[0] ?? null : null;
  }
});

export const getFeaturedPhotos = cache(async (limit = 4): Promise<PublicPhoto[]> => {
  const payload = await getPayloadSafe();
  if (!payload) return (await getPublishedPhotos(undefined, { limit: limit + 12 })).filter((photo) => photo.category !== "people").slice(0, limit);
  try {
    const result = await payload.find({
      collection: "photos",
      where: { and: [PHOTO_PUBLISHED_WHERE, { isHomeHero: { not_equals: true } }, { category: { not_equals: "people" } }] },
      sort: "-publishedAt",
      limit,
      depth: 2,
    });
    return result.docs
      .map((doc) => projectNativePhoto(doc as PhotoDoc))
      .filter((photo) => photo.category !== "people" && isReadyPhoto(photo));
  } catch {
    return (await getPublishedPhotos(undefined, { limit: limit + 12 })).filter((photo) => photo.category !== "people").slice(0, limit);
  }
});

export const getPhotoByMediaId = cache(async (mediaId: string): Promise<PublicPhoto | null> => {
  const payload = await getPayloadSafe();
  if (!payload || !mediaId) return null;
  const numericId = Number(mediaId);
  try {
    const result = await payload.find({
      collection: "photos",
      where: { and: [PHOTO_PUBLISHED_WHERE, { image: { equals: Number.isInteger(numericId) ? numericId : mediaId } }] },
      limit: 2,
      depth: 2,
    });
    if (result.docs.length !== 1) return null;
    const photo = projectNativePhoto(result.docs[0] as PhotoDoc);
    return isReadyPhoto(photo) ? photo : null;
  } catch {
    return null;
  }
});

/** Server-only crop evidence from exact native anonymous read. Preserve
 * legacy attribution even when no new crop permission is established. */
export const getCardPhotoByMediaId = cache(async (mediaId:number,mediaUrl:string):Promise<{photo:PublicPhoto;canCover:boolean}|null>=>{
 const payload=await getPayloadSafe();
 if(!payload||!Number.isSafeInteger(mediaId)||mediaId<=0)return null;
 try{
  const result=await payload.find({collection:"photos",where:{and:[PHOTO_PUBLISHED_WHERE,{image:{equals:mediaId}}]},limit:2,depth:1,overrideAccess:false,draft:false});
  if(result.totalDocs!==1||result.docs.length!==1)return null;
  const raw=result.docs[0] as PhotoDoc;
  if(!exactNativeCardPhoto(raw,mediaId,mediaUrl))return null;
  const photo=projectNativePhoto(raw);
  if(!isReadyPhoto(photo))return null;
  return {photo,canCover:allowsNativeCardCover(raw,mediaId,mediaUrl)};
 }catch{return null;}
});

export async function getSimilarPhotos(
  photo: PublicPhoto,
  limit = 4
): Promise<PublicPhoto[]> {
  const photos = await getPublishedPhotos({
    category: photo.category,
  });
  return photos.filter((p) => p.id !== photo.id).slice(0, limit);
}

export async function getPublishedPhotoSlugs(): Promise<string[]> {
  const photos = await getPublishedPhotos();
  return photos.map((p) => p.slug);
}
