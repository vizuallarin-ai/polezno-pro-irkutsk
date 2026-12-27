import type { Metadata } from "next";
import Link from "next/link";
import { ExploreMaterialCard } from "@/components/explore/explore-material-card";
import { getPublishedCityStories } from "@/lib/explore";
import { cityStoryCatalogHref, cityStoryCatalogPage, CITY_STORIES_TITLE } from "@/lib/city-stories";
import { sectionMetadata } from "@/lib/seo-metadata";
import { robotsForContentPresence } from "@/lib/seo/robots-policy";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ category?: string | string[]; page?: string | string[] }> };
const description = "Истории Иркутска: улицы и районы, архитектура, памятные места и другие городские материалы.";

async function readView(searchParams: Props["searchParams"]) {
  const [stories, query] = await Promise.all([getPublishedCityStories(), searchParams]);
  return cityStoryCatalogPage(stories, query.category, query.page);
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const view = await readView(searchParams);
  return sectionMetadata(cityStoryCatalogHref(view.category, view.page), {
    title: CITY_STORIES_TITLE,
    description,
    robots: robotsForContentPresence(!view.category && view.total > 0),
  });
}

export default async function CityStoriesPage({ searchParams }: Props) {
  const view = await readView(searchParams);
  return (
    <div data-sh-template="article-index" data-city-stories-catalog className="sh-template mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-8">
      <header className="mb-6 max-w-3xl">
        <h1 className="type-page-title mb-3">{CITY_STORIES_TITLE}</h1>
        <p className="type-lead text-muted-foreground">{description}</p>
      </header>
      {view.categories.length > 0 && (
        <nav className="mb-8 flex flex-wrap gap-2" aria-label="Категории историй">
          <Link className={`sh-button sh-button--${view.category === null ? "primary" : "secondary"}`}
            aria-current={view.category === null ? "page" : undefined} href={cityStoryCatalogHref()}>Все истории</Link>
          {view.categories.map(category => (
            <Link key={category.slug} className={`sh-button sh-button--${view.category === category.slug ? "primary" : "secondary"}`}
              aria-current={view.category === category.slug ? "page" : undefined}
              href={cityStoryCatalogHref(category.slug)}>{category.label}</Link>
          ))}
        </nav>
      )}
      {view.items.length ? (
        <section aria-label="Опубликованные истории" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {view.items.map(material => <ExploreMaterialCard key={material.id} material={material} headingLevel={2} />)}
        </section>
      ) : (
        <p role="status" className="py-6 text-muted-foreground">
          {view.category ? "В этой категории пока нет опубликованных материалов." : "Пока нет опубликованных материалов."}
        </p>
      )}
      {view.pages > 1 && (
        <nav className="mt-10 flex flex-wrap items-center justify-center gap-3" aria-label="Страницы историй">
          {view.page > 1 && <Link className="sh-button sh-button--secondary" href={cityStoryCatalogHref(view.category, view.page - 1)}>Назад</Link>}
          <span aria-current="page">Страница {view.page} из {view.pages}</span>
          {view.page < view.pages && <Link className="sh-button sh-button--secondary" href={cityStoryCatalogHref(view.category, view.page + 1)}>Далее</Link>}
        </nav>
      )}
    </div>
  );
}
