import type { Metadata } from "next";
import Link from "next/link";
import { PlaceDirectoryCard } from "@/components/places/place-directory-card";
import { completePublicPlaces } from "@/lib/discovery";
import { placeCatalogPage, placeDirectoryHref } from "@/lib/place-catalog-pagination";
import { sectionMetadata } from "@/lib/seo-metadata";

type Props = { searchParams?: Promise<{ placesPage?: string | string[] }> };
export const dynamic = "force-dynamic";
const titleWords = ["Достопримечательности", "Иркутска"] as const;
const title = titleWords.join(" ");
const description = "Места Иркутска с описаниями, адресами и фотографиями, которые опубликованы в городском путеводителе.";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const places = await completePublicPlaces();
  const page = placeCatalogPage(places.length, (await searchParams)?.placesPage);
  return sectionMetadata(placeDirectoryHref(page.page), {
    title: page.page > 1 ? `${title} - страница ${page.page}` : title,
    description,
    ...(!places.length ? { robots: { index: false, follow: true } } : {}),
  });
}

export default async function PlacesPage({ searchParams }: Props) {
  // A failed or truncated native selection must hit the existing public error
  // boundary, not masquerade as an empty catalog.
  const places = await completePublicPlaces();
  const page = placeCatalogPage(places.length, (await searchParams)?.placesPage);
  const visiblePlaces = places.slice(page.start, page.end);
  return (
    <article data-sh-template="places-index" className="mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-8">
      <header className="mb-9 max-w-3xl">
        <h1 className="type-page-title text-balance leading-[1.13]! max-[640px]:text-[clamp(1.35rem,6.2vw,2.4rem)]!">
          <span className="whitespace-nowrap">{titleWords[0]}</span>{" "}<span className="whitespace-nowrap">{titleWords[1]}</span>
        </h1>
      </header>
      {visiblePlaces.length > 0 ? (
        <section aria-label="Каталог достопримечательностей">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visiblePlaces.map(place => <PlaceDirectoryCard key={place.id} place={place} />)}
          </div>
          {page.pages > 1 && <nav aria-label="Страницы достопримечательностей" className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {page.page > 1 && <Link className="sh-button sh-button--secondary" href={placeDirectoryHref(page.page - 1)}>Назад</Link>}
            <span className="type-meta text-muted-foreground" aria-current="page">Страница {page.page} из {page.pages}</span>
            {page.page < page.pages && <Link className="sh-button sh-button--secondary" href={placeDirectoryHref(page.page + 1)}>Далее</Link>}
          </nav>}
        </section>
      ) : <p className="type-lead text-muted-foreground">Достопримечательности пока не опубликованы.</p>}
    </article>
  );
}
