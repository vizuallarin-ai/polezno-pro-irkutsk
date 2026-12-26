import { ManagedText } from "@/components/cms/managed-text";
import { ShareButton } from "@/components/ui/share-button";
import { PhotoCredit } from "@/components/visual/photo-credit";
import {SaveControl} from "@/components/traveler/save-control";
import { JsonLd } from "@/components/seo/json-ld";
import { absoluteCanonical } from "@/lib/seo/canonical";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildPageMetadata } from "@/lib/seo-metadata";
import { normalizePublicHttpsUrl } from "@/lib/contact-display";
import { getSiteSettings } from "@/lib/site-settings";
import { discovery, eventsAtPlace, publicPlaces } from "@/lib/discovery";
import { formatRussianText as ru } from "@/lib/typography/russian";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const [places, settings] = await Promise.all([publicPlaces(), getSiteSettings()]);
  const place = places.find(item => item.slug === slug);
  if (!place) notFound();
  const photo = place.photos?.find(row => typeof row.image === "object")?.image;
  return buildPageMetadata({
    title: place.title, description: place.description || place.address,
    coverUrl: typeof photo === "object" ? photo.url : settings.ogImageUrl,
  }, place.title, settings, { path: `/places/${encodeURIComponent(slug)}` });
}

export default async function PlacePage({ params }: Props) {
  const { slug } = await params;
  const all = await discovery();
  const item = all.find(row => row.place.slug === slug);
  if (!item) notFound();
  const { place, photos, articles, excursions, walks, versions } = item;
  const { lat, lng } = place.coordinates;
  const website = normalizePublicHttpsUrl(place.website);
  const events = await eventsAtPlace(place);
  const nearby = all.filter(other => other !== item && other.articles.some(a => articles.includes(a)));
  const links = [
    ...articles.slice(0, 2).map(a => ["История", a.title, "/explore/" + a.slug]),
    ...events.map(e => ["Событие", e.title, "/events/" + e.slug]),
    ...walks.filter(r => r.slug !== place.sourceRoute?.slug).slice(0, 2).map(r => ["Маршрут", r.title, "/map/" + r.slug]),
    ...excursions.slice(0, 2).map(e => ["Экскурсия с Алёной", e.title, "/excursions/" + e.slug]),
    ...nearby.slice(0, 2).map(({ place: p }) => ["Из той же истории", p.title, "/places/" + p.slug]),
    ...versions.map(v => ["Паспорт путешественника", v === "child" ? "Детский паспорт" : "Взрослый паспорт", "/passport?version=" + v + "#route"]),
  ];
  return (
    <article data-sh-template="place" className="mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-8">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Place",
        name: place.title,
        url: absoluteCanonical(`/places/${encodeURIComponent(place.slug)}`),
        ...(place.description && { description: place.description }),
        ...(place.address && { address: place.address }),
        ...(Number.isFinite(lat) && Number.isFinite(lng) && {
          geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lng },
        }),
      }} />
      <Link href="/discover/guest#places" className="type-ui-label inline-flex min-h-11 items-center">← Достопримечательности</Link>
      <h1 className="type-page-title mb-4 mt-4 max-w-5xl text-balance leading-[1.13]!">{ru(place.title.replace(" - ", "\u00a0- "))}</h1>
      <SaveControl target={{kind:"place",id:String(place.id)}} />
      <div className="mb-4"><ShareButton kind="place" slug={place.slug} title={place.title} /></div>
      {(place.address?.trim() || place.workingHours?.trim() || website || (Number.isFinite(lat) && Number.isFinite(lng))) && (
        <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border pb-4">
          {place.address?.trim() && <p className="font-medium">{ru(place.address)}</p>}
          {Number.isFinite(lat) && Number.isFinite(lng) && (
            <a className="sh-button sh-button--secondary" target="_blank" rel="noopener noreferrer"
              href={`https://yandex.ru/maps/?pt=${lng},${lat}&z=17&l=map`}>Открыть на карте ↗</a>
          )}
          {website && <a className="sh-button sh-button--secondary" href={website} target="_blank" rel="noopener noreferrer">Сайт места ↗</a>}
          {place.workingHours?.trim() && <p className="basis-full text-sm text-muted-foreground">Часы работы: {ru(place.workingHours)}</p>}
        </div>
      )}
      <div className="grid items-start gap-6 lg:gap-10 lg:has-[figure]:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
        <div>
          {place.description && <p data-place-description className="type-lead max-w-[48ch] text-pretty whitespace-pre-line" style={place.descriptionVerbatim ? { whiteSpace: "pre-wrap" } : undefined}>{place.descriptionVerbatim ? place.description : ru(place.description)}</p>}
          {place.sourceStory && <section className="mt-6 border-t border-border pt-5" data-place-source-story-section>
            <h2 className="type-editorial mb-2">История из маршрута</h2>
            <p data-place-source-story className="type-lead max-w-[48ch] text-pretty" style={{ whiteSpace: "pre-wrap" }}>{place.sourceStory}</p>
          </section>}
          {place.sourceWhatToNotice && <section className="mt-6 border-t border-border pt-5">
            <h2 className="type-editorial mb-2">На что обратить внимание</h2>
            <p className="whitespace-pre-line">{ru(place.sourceWhatToNotice)}</p>
          </section>}
          {place.editorialNote && <aside data-place-editorial-note className="mt-6 rounded-[var(--sh-radius-card-a)] border border-border p-4 text-sm">
            <h2 className="font-medium">Примечание редакции</h2>
            <p className="mt-2 whitespace-pre-line">{ru(place.editorialNote)}</p>
            {place.editorialNoteSource && <a className="sh-button sh-button--secondary mt-3" href={place.editorialNoteSource} target="_blank" rel="noopener noreferrer">Источник уточнения ↗</a>}
          </aside>}
        </div>
        <div className="space-y-6">
          {place.photos?.slice(0, 3).map(({ image, caption }) => {
            if (typeof image !== "object" || !image.url?.startsWith("/")) return null;
            const photo = photos.find(p => p.image === image.id);
            return <figure key={image.id}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--sh-radius-card-a)] shadow-[var(--sh-shadow-card)]">
                <Image src={image.url} alt={image.alt || place.title} fill sizes="(min-width: 1280px) 654px, (min-width: 1024px) 54vw, calc(100vw - 48px)" className="object-cover" />
                {photo && <Link className="photo-credit-overlay" href={`/explore/photos/${photo.slug}`}><PhotoCredit author={photo.authorName} linked /></Link>}
              </div>
              <figcaption className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {caption?.trim() && <p>{ru(caption)}</p>}
                {!photo && !caption?.trim() && image.caption}
              </figcaption>
            </figure>;
          })}
        </div>
      </div>
      {place.sourceRoute && <section data-place-source-route className="mt-12 border-t border-border pt-6">
        <h2 className="type-section-title mb-4">Входит в маршрут</h2>
        <a className="sh-button sh-button--secondary" href={`/map/${encodeURIComponent(place.sourceRoute.slug)}`}>{ru(place.sourceRoute.title)} →</a>
      </section>}
      {links.length > 0 && <section className="mt-12">
        <h2 className="type-section-title mb-6"><ManagedText field="places_slug_01" /></h2>
        {links.map(([kind, title, href]) => <Link key={href} href={href} className="grid gap-2 border-t border-border py-5 hover:text-baikal md:grid-cols-[1fr_2fr]">
          <span className="type-eyebrow text-muted-foreground">{kind}</span>
          <span className="type-editorial">{ru(title)} →</span>
        </Link>)}
      </section>}
    </article>
  );
}
