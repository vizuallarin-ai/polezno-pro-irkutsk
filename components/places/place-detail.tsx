import { ManagedText } from "@/components/cms/managed-text";
import { ShareButton } from "@/components/ui/share-button";
import { PhotoCredit } from "@/components/visual/photo-credit";
import {SaveControl} from "@/components/traveler/save-control";
import { JsonLd } from "@/components/seo/json-ld";
import { absoluteCanonical } from "@/lib/seo/canonical";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { normalizePublicHttpsUrl } from "@/lib/contact-display";
import { discovery, eventsAtPlace,readDiscoveryForPlaces } from "@/lib/discovery";
import { formatRussianText as ru } from "@/lib/typography/russian";
import { groupPlaceRelatedLinks, type PlaceRelatedLink } from "@/lib/place-detail-presentation";

import type {PublicPlace} from "@/lib/route-place-source";
import {travelerHref} from "@/lib/traveler/guest";
import {travelerContentHref} from "@/lib/traveler/content-navigation";
const relatedAppHref=(href:string)=>travelerContentHref(href)||href;
export async function PlaceDetail({slug,travelerMode=false,admittedPlaces}:{slug:string;travelerMode?:boolean;admittedPlaces?:PublicPlace[]}) {
  if(travelerMode&&!admittedPlaces)throw Error("missing public selection");
  const all = travelerMode?await readDiscoveryForPlaces(admittedPlaces!,true):await discovery();
  const item = all.find(row => row.place.slug === slug);
  if (!item) notFound();
  const { place, photos, articles, excursions, walks, versions } = item;
  const { lat, lng } = place.coordinates;
  const website = normalizePublicHttpsUrl(place.website);
  const events = await eventsAtPlace(place,travelerMode);
  const nearby = all.filter(other => other !== item && other.articles.some(a => articles.includes(a)));
  const links: PlaceRelatedLink[] = [
    ...articles.slice(0, 2).map(a => ({group:"history" as const, kind:"Читать историю", title:a.title, href:"/explore/" + a.slug})),
    ...events.map(e => ({group:"visit" as const, kind:"Событие", title:e.title, href:"/events/" + e.slug})),
    ...walks.filter(r => r.slug !== place.sourceRoute?.slug).slice(0, 2).map(r => ({group:"visit" as const, kind:"Маршрут", title:r.title, href:"/map/" + r.slug})),
    ...excursions.slice(0, 2).map(e => ({group:"visit" as const, kind:"Экскурсия с Алёной", title:e.title, href:"/excursions/" + e.slug})),
    ...nearby.slice(0, 2).map(({place:p}) => ({group:"more" as const, kind:"Из той же истории", title:p.title, href:"/places/" + p.slug})),
    ...versions.map(v => ({group:"more" as const, kind:"Паспорт путешественника", title:v === "child" ? "Детский паспорт" : "Взрослый паспорт", href:"/passport?version=" + v + "#route"})),
  ];
  const relatedGroups = groupPlaceRelatedLinks(links, place.sourceRoute ? "/map/" + place.sourceRoute.slug : undefined);
  const relatedSections = [
    { title:"История места", links:relatedGroups.history },
    { title:"Как посетить", links:relatedGroups.visit },
    { title:"Также по теме", links:relatedGroups.more },
  ].filter(section => section.links.length > 0);
  return (
    <article data-sh-template="place" className={travelerMode?"mx-auto max-w-7xl px-6 pb-12 pt-6 lg:px-8":"mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-8"}>
      {!travelerMode&&<JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Place",
        name: place.title,
        url: absoluteCanonical(`/places/${encodeURIComponent(place.slug)}`),
        ...(place.description && { description: place.description }),
        ...(place.address && { address: place.address }),
        ...(Number.isFinite(lat) && Number.isFinite(lng) && {
          geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lng },
        }),
      }} />}
      <Link href={travelerMode?"/my/places":"/places"} className="type-ui-label inline-flex min-h-11 items-center">← Достопримечательности</Link>
      <h1 className="type-page-title mb-4 mt-4 max-w-5xl text-balance leading-[1.13]!">{ru(place.title.replace(" - ", "\u00a0- "))}</h1>
      <div data-place-utility className="mb-6 border-b border-border pb-2">
        {place.address?.trim() && <p className="font-medium">{ru(place.address)}</p>}
        {place.workingHours?.trim() && <p className="mt-1 text-sm text-muted-foreground">Часы работы: {ru(place.workingHours)}</p>}
        {(website || (Number.isFinite(lat) && Number.isFinite(lng))) && <div className="flex flex-wrap items-center gap-2 mt-3">
          {Number.isFinite(lat) && Number.isFinite(lng) && (
            <a className="sh-button sh-button--secondary" target="_blank" rel="noopener noreferrer"
              href={`https://yandex.ru/maps/?pt=${lng},${lat}&z=17&l=map`}>Открыть на карте</a>
          )}
          {website && <a className="sh-button sh-button--secondary" href={website} target="_blank" rel="noopener noreferrer">Сайт места</a>}
        </div>}
        <SaveControl
          target={{kind:"place",id:String(place.id)}} myLabel={travelerMode?"Мои сохранённые":undefined}
          extraAction={<ShareButton kind="place" slug={place.slug} title={place.title} />}
        />
      </div>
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
            {place.editorialNoteSource && <a className="sh-button sh-button--secondary mt-3" href={place.editorialNoteSource} target="_blank" rel="noopener noreferrer">Источник уточнения</a>}
          </aside>}
        </div>
        <div className="space-y-6">
          {place.photos?.slice(0, 3).map(({ image, caption }) => {
            if (typeof image !== "object" || !image.url?.startsWith("/")) return null;
            const photo = photos.find(p => p.image === image.id);
            return <figure key={image.id}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--sh-radius-card-a)] shadow-[var(--sh-shadow-card)]">
                <Image src={image.url} alt={image.alt || place.title} fill sizes="(min-width: 1280px) 654px, (min-width: 1024px) 54vw, calc(100vw - 48px)" className="object-cover" />
                {photo && <Link className="photo-credit-overlay" aria-label={travelerMode?("Сведения о фотографии"+(photo.authorName?", автор "+photo.authorName:"")):undefined} href={travelerMode?`/my/photos/${photo.slug}`:`/explore/photos/${photo.slug}`}><PhotoCredit author={photo.authorName} linked /></Link>}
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
        <a className="sh-button sh-button--secondary" href={travelerMode?travelerHref({kind:"route",slug:place.sourceRoute.slug}):`/map/${encodeURIComponent(place.sourceRoute.slug)}`}>{ru(place.sourceRoute.title)} →</a>
      </section>}
      {relatedSections.length > 0 && <section data-place-related className="mt-10 border-t border-border pt-6">
        <h2 className="type-section-title mb-5"><ManagedText field="places_slug_01" /></h2>
        <div className="space-y-6">
          {relatedSections.map(section => <section key={section.title}>
            <h3 className="type-ui-label mb-2">{section.title}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {section.links.map(({kind, title, href}) => <li key={href}>
                <Link href={travelerMode?relatedAppHref(href):href} className="sh-button sh-button--secondary flex-col items-start! justify-center! gap-1! w-full h-full text-left min-h-11 whitespace-normal break-words min-w-0">
                  <span className="type-meta text-muted-foreground">{kind}{travelerMode&&relatedAppHref(href)===href?" на сайте":null}</span>
                  <span className="font-medium">{ru(title)}</span>
                </Link>
              </li>)}
            </ul>
          </section>)}
        </div>
      </section>}
    </article>
  );
}
