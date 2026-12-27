import { ManagedText } from "@/components/cms/managed-text";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildPageMetadata } from "@/lib/seo-metadata";
import { discovery, publicPlaces } from "@/lib/discovery";
import { getExperienceCatalog } from "@/lib/experiences";
import { HOME_SCENARIO_DEFAULTS } from "@/lib/home-content";
import { getNavigation } from "@/lib/navigation";
import { getSiteSettings } from "@/lib/site-settings";
import { formatRussianText as ru } from "@/lib/typography/russian";
import { placeCatalogPage, placeCatalogHref, placeDirectoryHref } from "@/lib/place-catalog-pagination";
import { PlaceDirectoryCard } from "@/components/places/place-directory-card";
import { NoBreakGuestDuration } from "@/components/ui/no-break-guest-duration";

import { DiscoverTourSection, DiscoverIdeasSection, type DiscoverIdea } from "@/components/sections/discover-sections";

type Props = { params: Promise<{ audience: string }>; searchParams?: Promise<{ placesPage?: string | string[] }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) {
  const { audience } = await params;
  if (audience !== "local" && audience !== "guest") notFound();
  const settings = await getSiteSettings();
  const scenario = settings.homeScenarios.find(item => item.id === audience);
  const preset = HOME_SCENARIO_DEFAULTS.find(item => item.id === audience);
  const title = scenario && scenario.title !== preset?.title ? scenario.title : audience === "local" ? "Для иркутян" : "Для гостей города";
  const description = scenario && scenario.description !== preset?.description ? scenario.description :
    audience === "local" ? "Необычные прогулки с Алёной Ямщиковой, городские истории и идеи для выходных в Иркутске." :
      "Достопримечательности Иркутска, экскурсии с Алёной Ямщиковой и идеи для первого знакомства с городом.";
  return buildPageMetadata({ title, description, coverUrl: scenario?.photo?.url || settings.ogImageUrl }, title, settings, { path: "/discover/" + audience });
}

export default async function DiscoverPage({ params, searchParams }: Props) {
  const { audience } = await params;
  if (audience !== "local" && audience !== "guest") notFound();
  const local = audience === "local";
  const [places, catalog, nav, settings] = await Promise.all([
    local ? discovery() : publicPlaces().then(rows => rows.map(place => ({ place, articles: [] }))),
    getExperienceCatalog(), getNavigation(), getSiteSettings(),
  ]);
  const page = placeCatalogPage(places.length, (await searchParams)?.placesPage);
  const visiblePlaces = local ? places.slice(0,3) : places.slice(page.start, page.end);
  const scenario = settings.homeScenarios?.find(item => item.id === audience);
  const preset = HOME_SCENARIO_DEFAULTS.find(item => item.id === audience);
  const title = scenario && scenario.title !== preset?.title ? scenario.title : local ? "Выходные в знакомом городе" : "Впервые в Иркутске";
  const intro = scenario && scenario.description !== preset?.description ? scenario.description : undefined;
  const selected = [...new Map(scenario?.relatedMaterials?.map(item => [item.href, item])).values()];
  const tours = catalog.experiences.filter(e => e.kind === "excursion");
  const walks = catalog.experiences.filter(e => e.isSelfGuided);
  const choices = tours.filter(e => local
    ? /скетч|подворот|неиркутск|мастер-класс/i.test(e.title + " " + e.description)
    : /историческое ядро|обзорная|основани[яе]/i.test(e.description));
  const club = nav.allLinks.find(item => item.id === "club");
  const ideas: DiscoverIdea[] = [
    { href: "/events", label: "Афиша и предложения событий", kind: "events" },
    { href: "/passport?version=child#versions", label: "С детьми · детский паспорт", kind: "children" },
    { href: "/passport#route", label: "Паспорт путешественника", kind: "passport" },
  ];
  if (local) {
    ideas.push({ href: "/explore/photos", label: "Город в фотографиях", kind: "photos" });
    if (club) ideas.push({ href: club.href, label: club.label, kind: "club", external: true });
  } else {
    ideas.push({ href: "/souvenirs", label: "Сувениры из Иркутска", kind: "souvenirs" });
    if (settings.homeTopics.baikal.visible) ideas.push({ href: "/#baikal", label: "Байкал из Иркутска", kind: "baikal" });
    ideas.push({ href: "/contact?intent=walk&sourceBlock=guest-program#lead-form", label: "Составить индивидуальную программу", kind: "custom" });
  }
  return (
    <article data-sh-template="discover" className="mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-8">
      <header className="grid gap-8 pb-12 lg:grid-cols-2 lg:items-end">
        <div>
          <p className="type-eyebrow mb-5 text-muted-foreground">{local ? <ManagedText field="discover_audience_01" /> : <ManagedText field="discover_audience_02" />}</p>
          <h1 className="type-page-title max-w-[16ch] text-balance leading-[1.12]!">{scenario && scenario.title !== preset?.title ? ru(scenario.title) : <ManagedText field={local ? "discover_local_title" : "discover_guest_title"} fallback={title} />}</h1>
        </div>
        <div>
          <p className="type-lead max-w-xl text-pretty">{intro ? (local ? ru(intro) : <NoBreakGuestDuration text={ru(intro)} />) : <ManagedText field={local ? "discover_local_intro" : "discover_guest_intro"} keepGuestDurationTogether={!local} />}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {tours.some(e => e.filters.includes("1-2h")) && <Link className="sh-button sh-button--primary" href="/map?filter=1-2h">Прогулки на 1–2 часа</Link>}
            {(walks.length > 0 || places.length > 0) && <Link className="sh-button sh-button--secondary" href={walks.length ? "/map?filter=self-guided" : "#places"}>Самостоятельно</Link>}
          </div>
        </div>
      </header>
      {scenario?.body && <p className="mb-9 max-w-2xl whitespace-pre-line">{ru(scenario.body)}</p>}
      {selected.length > 0 && <section className="border-y border-border py-9">
        <h2 className="type-section-title mb-5"><ManagedText field="discover_audience_03" /></h2>
        {selected.map(item => (
          <Link className="type-editorial block border-t border-border py-5 hover:text-baikal" key={item.href} href={item.href}>
            {ru(item.title)} →
          </Link>
        ))}
      </section>}
      {selected.length === 0 && !!tours.length && <DiscoverTourSection
        title={local && choices.length ? "Необычные прогулки" : "С Алёной по городу"} titleField={local && choices.length ? "discover_local_tours" : "discover_guest_tours"}
        tours={(choices.length ? choices : tours).slice(0, 3)}
      />}
      {places.length > 0 && <section id="places" className="scroll-mt-28 py-12">
        <h2 className="type-section-title mb-8 max-[420px]:text-[clamp(1.15rem,6.2vw,1.5rem)]!">{local ? <ManagedText field="discover_audience_04" /> : <ManagedText field="discover_audience_05" />}</h2>
        <div className={`grid gap-6 ${local ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-3"}`}>
          {visiblePlaces.map(({ place, articles }) => {
            if (!local) return <PlaceDirectoryCard key={place.id} place={place} heading="h3" />;
            const image = place.photos?.[0]?.image;
            const story = articles[0];
            return <Link key={place.id} href={story ? "/explore/" + story.slug : "/places/" + place.slug}
              className="sh-place-card overflow-hidden rounded-[var(--sh-radius-card-a)] bg-card shadow-[var(--sh-shadow-card)]">
              {typeof image === "object" && image.url && <div className="relative aspect-[4/3]"><Image src={image.url} alt={image.alt || place.title} fill sizes="(max-width:767px) 100vw, 33vw" className="object-cover" /></div>}
              <h3 className="type-editorial p-5 leading-[1.18]!">{ru(story ? story.title : place.title.replace(" - ", "\u00a0- "))} →</h3>
              {story?.subtitle && <p className="e5-story-deck px-5 pb-5">{ru(story.subtitle)}</p>}
            </Link>;
          })}
        </div>
        {local && places.length > 3 && <Link className="sh-button sh-button--secondary mt-6" href={placeDirectoryHref(1)}>Все достопримечательности</Link>}
        {!local && page.pages > 1 && <nav aria-label="Страницы достопримечательностей" className="mt-8 flex flex-wrap items-center justify-between gap-3">
          {page.page > 1 && <Link className="sh-button sh-button--secondary" href={placeCatalogHref(page.page - 1)}>Назад</Link>}
          <span className="type-meta text-muted-foreground" aria-current="page">Страница {page.page} из {page.pages}</span>
          {page.page < page.pages && <Link className="sh-button sh-button--secondary" href={placeCatalogHref(page.page + 1)}>Далее</Link>}
        </nav>}
      </section>}
      <DiscoverIdeasSection title={local ? "Ещё идеи для выходных" : "Что ещё успеть"} titleField={local ? "discover_local_ideas" : "discover_guest_ideas"} ideas={ideas} />
    </article>
  );
}
