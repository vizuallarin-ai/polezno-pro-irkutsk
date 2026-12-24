import { publicMediaSignal } from "@/lib/search/media";
import type { Place } from "@/payload-types";

/** Deliberately minimal site projection; never carry a hydrated Media document. */
export function publicPlaceImage(raw: unknown) {
  const media = publicMediaSignal(raw);
  if (!media?.url?.startsWith("/") || media.url.startsWith("//")) return undefined;
  const caption = (raw as { caption?: unknown }).caption;
  return { id: media.id, visibility: media.visibility, url: media.url, alt: media.alt, caption: typeof caption === "string" ? caption : undefined };
}

export function publicPlacePhotos(photos: Place["photos"]) {
  return (photos ?? []).flatMap(row => {
    const image = publicPlaceImage(row.image);
    return image ? [{ image, caption: row.caption, id: row.id }] : [];
  });
}