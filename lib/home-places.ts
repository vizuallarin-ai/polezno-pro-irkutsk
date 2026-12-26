import { commercialInputFromDoc, isPublicPublishedReady } from "@/lib/content-readiness";

import { publicPlaceImage } from "@/lib/public-place-media";

type PlacePhoto = { image?: unknown; caption?: string | null };
type Place = { id: number | string; title: string; slug?: string | null; address?: string | null; description?: string | null; descriptionVerbatim?: true; category?: string | null; photos?: PlacePhoto[] | null };
type Article = { title: string; slug: string; relatedPlaces?: (number | Place)[] | null; status?: string | null; _status?: string | null };
export type HomePlace = { id: string; placeSlug?: string; title: string; address: string; description: string; descriptionVerbatim?: true; category?: string; photoUrl?: string; photoAlt?: string; photoCaption?: string; slug?: string; story?: string };

/** Global settings selection is the publication decision; stories are optional. */
export function selectHomePlaces(selected: (number | Place)[], articles: Article[]): HomePlace[] {
  const places = new Map<string, HomePlace>();
  for (const place of selected) {
    if (!place || typeof place !== "object" || !place.title) continue;
    const firstPhoto = place.photos?.find((item) => item && publicPlaceImage(item.image));
    const media = publicPlaceImage(firstPhoto?.image);
    const photoUrl = media?.url;
    places.set(String(place.id), {
      id: String(place.id),
      placeSlug: place.slug || undefined,
      title: place.title,
      address: place.address || "",
      description: place.description || "",
      ...(place.descriptionVerbatim ? { descriptionVerbatim: true as const } : {}),
      category: place.category || undefined,
      photoUrl: photoUrl?.startsWith("/") ? photoUrl : undefined,
      photoAlt: media?.alt || place.title,
      photoCaption: firstPhoto?.caption || undefined,
    });
  }
  for (const article of articles) {
    if (!article.slug || !Array.isArray(article.relatedPlaces) ||
        !isPublicPublishedReady(commercialInputFromDoc("article", article))) continue;
    for (const place of article.relatedPlaces) {
      const id = typeof place === "object" && place ? place.id : place;
      const selectedPlace = places.get(String(id));
      if (selectedPlace && !selectedPlace.slug) {
        selectedPlace.slug = article.slug;
        selectedPlace.story = article.title;
      }
    }
  }
  return Array.from(places.values());
}
