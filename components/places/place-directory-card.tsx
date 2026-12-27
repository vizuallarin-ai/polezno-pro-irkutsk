import Image from "next/image";
import Link from "next/link";
import { PLACE_CATEGORY_LABELS } from "@/lib/content-labels";
import type { PublicPlace } from "@/lib/route-place-source";
import { formatRussianText as ru } from "@/lib/typography/russian";

/** The caller provides a place from the public, owner-selected projection.
 * A missing image is not replaced with invented content. The card is one link. */
export function PlaceDirectoryCard({ place, heading = "h2" }: { place: PublicPlace; heading?: "h2" | "h3" }) {
  const Heading = heading;
  const image = place.photos[0]?.image;
  const category = place.category && PLACE_CATEGORY_LABELS[place.category];
  return (
    <Link href={`/places/${encodeURIComponent(place.slug)}`}
      className="sh-place-card sh-card-interaction flex min-w-0 flex-col overflow-hidden rounded-[var(--sh-radius-card-a)] border border-border bg-card">
      {image && <div className="relative aspect-[16/10] overflow-hidden">
        <Image src={image.url} alt={image.alt || place.title} fill sizes="(max-width:767px) 100vw, (max-width:1023px) 50vw, 33vw" className="object-cover" />
      </div>}
      <div className="flex flex-1 flex-col p-5 md:p-6">
        {category && <p className="type-meta mb-2 text-muted-foreground">{category}</p>}
        <Heading className="sh-card-title type-editorial text-balance">{ru(place.title)}</Heading>
        {place.address && <p className="mt-3 text-sm text-muted-foreground">{ru(place.address)}</p>}
      </div>
    </Link>
  );
}
