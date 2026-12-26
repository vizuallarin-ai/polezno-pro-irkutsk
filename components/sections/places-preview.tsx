import { ManagedText } from "@/components/cms/managed-text";
import Image from "next/image";
import { PLACE_CATEGORY_LABELS } from "@/lib/content-labels";
import Link from "next/link";
import { publicPlaces } from "@/lib/discovery";
import { formatRussianText } from "@/lib/typography/russian";
import { selectHomePlaces } from "@/lib/home-places";

/** Saving the homepage selection is the explicit publication decision for Places. */
export async function PlacesPreviewSection({ className = "" }: { className?: string }) {
  const places = selectHomePlaces(await publicPlaces(), []);
  if (!places.length) return null;
  return (
    <section className={`section-pad ${className}`.trim()} id="home-places" aria-labelledby="home-places-heading">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="sh-collection-heading mx-auto max-w-3xl">
          <h2 id="home-places-heading" className="type-section-title"><ManagedText field="home_placespreview_01" /></h2>
          <p className="mt-4 max-w-2xl text-muted-foreground"><ManagedText field="home_placespreview_02" /></p>
        </div>
        {places.length ? <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {places.map((place) => (
            <Link key={place.id} href={`/places/${place.placeSlug}`} className="sh-place-card sh-card-interaction block min-w-0 overflow-hidden rounded-[var(--sh-radius-card-a)] border border-border bg-card">
              {place.photoUrl && <figure className="relative m-0 aspect-[16/10] overflow-hidden">
                <Image src={place.photoUrl} alt={formatRussianText(place.photoAlt || place.title)} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
                {place.photoCaption && place.photoCaption.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru") !== place.title.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru") && <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-10 text-sm text-white">{formatRussianText(place.photoCaption)}</figcaption>}
              </figure>}
              <div className="p-5 md:p-6">
                {place.category && PLACE_CATEGORY_LABELS[place.category] && (
                  <p className="type-meta mb-2 text-muted-foreground">{PLACE_CATEGORY_LABELS[place.category]}</p>
                )}
                <h3 className="sh-card-title type-editorial text-balance">{formatRussianText(place.title.replace(" - ", "\u00a0- "))}</h3>
                {place.address && <p className="mt-3 text-sm text-muted-foreground">{formatRussianText(place.address)}</p>}
                {place.description && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{place.descriptionVerbatim ? place.description : formatRussianText(place.description)}</p>}
                <span className="sh-context-action mt-3 text-sm text-baikal">Узнать о месте →</span>
              </div>
            </Link>
          ))}
        </div> : <div className="mt-10 border-y border-border py-8 text-muted-foreground">
          <p>Подборка достопримечательностей сейчас недоступна. Городские истории можно посмотреть в разделе исследования.</p>
          <Link className="mt-4 inline-flex min-h-11 items-center border-b border-foreground text-sm text-foreground" href="/explore">Исследовать город</Link>
        </div>}
      </div>
    </section>
  );
}
