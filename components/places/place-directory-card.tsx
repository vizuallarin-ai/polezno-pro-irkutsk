import { PLACE_CATEGORY_LABELS } from "@/lib/content-labels";
import type { PublicPlace } from "@/lib/route-place-source";
import { formatRussianText as ru } from "@/lib/typography/russian";
import { EditorialCard, EditorialCardAction } from "@/components/visual/editorial-card";

/** The caller provides the public owner-selected projection. A native type
 * label is shown only when specific; generic/other records stay "Место".
 * Never infer a different category, invent a description or substitute media. */
export function PlaceDirectoryCard({ place, heading = "h2" }: { place: PublicPlace; heading?: "h2" | "h3" }) {
  const photo = place.photos[0];
  const image = photo?.image;
  const href = `/places/${encodeURIComponent(place.slug)}`;
  const category = place.category && place.category !== "sight" && place.category !== "other"
    ? PLACE_CATEGORY_LABELS[place.category] : undefined;
  const description = place.description?.trim() ? place.description : undefined;
  return <EditorialCard kind="place"
    headingLevel={heading === "h2" ? 2 : 3} label={category || "Место"}
    title={ru(place.title)}
    media={image ? { id: image.id, url: image.url, alt: image.alt || place.title, caption: photo?.caption?.trim() ? photo.caption : image.caption } : undefined}
    summary={description ? (place.descriptionVerbatim ? description : ru(description)) : undefined}
    facts={place.address?.trim() ? <span>{ru(place.address)}</span> : undefined}
    actions={<EditorialCardAction href={href} ariaLabel={"Подробнее: " + place.title}>Подробнее</EditorialCardAction>}
  />;
}
