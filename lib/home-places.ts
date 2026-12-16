import { commercialInputFromDoc, isPublicPublishedReady } from "@/lib/content-readiness";

type Place = { id: number | string; title: string; address?: string | null; description?: string | null };
type Article = { title: string; slug: string; relatedPlaces?: (number | Place)[] | null; status?: string | null; _status?: string | null };
export type HomePlace = { id: string; title: string; address: string; description: string; slug?: string; story?: string };

/** Global settings selection is the publication decision; stories are optional. */
export function selectHomePlaces(selected: (number | Place)[], articles: Article[]): HomePlace[] {
  const places = new Map<string, HomePlace>();
  for (const place of selected) {
    if (!place || typeof place !== "object" || !place.title) continue;
    places.set(String(place.id), { id: String(place.id), title: place.title, address: place.address || "", description: place.description || "" });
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
