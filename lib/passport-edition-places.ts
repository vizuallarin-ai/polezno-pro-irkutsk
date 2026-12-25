import { isValidSlug } from "@/lib/slug";

type EditionPlace = { id: string; slug: string; title: string; address?: string; publicHref?: string };

/** Compact public edition context, not a claim of stamp availability or standalone publication. */
export function compactPassportPlaces(places: readonly EditionPlace[] | null | undefined, version: "adult" | "child", preview = false) {
  if (version !== "adult" || !Array.isArray(places)) return []; // Child remains the explicitly approved prelaunch state.
  const seen = new Set<string>();
  return places.flatMap(place => {
    if (!place.id || !place.title?.trim() || !isValidSlug(place.slug) || seen.has(place.id)) return [];
    seen.add(place.id);
    const expected = "/places/" + place.slug;
    return [{
      id: place.id,
      title: place.title.trim(),
      address: place.address?.trim() || "",
      href: !preview && place.publicHref === expected ? expected : undefined,
    }];
  });
}
