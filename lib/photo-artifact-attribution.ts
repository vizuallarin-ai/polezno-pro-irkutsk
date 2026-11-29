import cityMediaManifest from "@/docs/owner-content/licensed-city-media/manifest.json";

type CityMediaEntry = (typeof cityMediaManifest.photos)[number];

/** Visitor-facing adaptation note for approved licensed city photographs. */
export function getPhotoArtifactAttribution(slug: string): { sourceTitle?: string; modificationNote?: string } | undefined {
  const entry = cityMediaManifest.photos.find(
    (photo: CityMediaEntry) => photo.id === slug,
  );
  if (!entry) return undefined;
  return { sourceTitle: entry.sourceTitle, modificationNote: entry.modification };
}
