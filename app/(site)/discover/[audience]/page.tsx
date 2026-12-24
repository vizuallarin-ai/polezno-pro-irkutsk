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

type Props = { params: Promise<{ audience: string }> };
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

export default async function DiscoverPage({ params }: Props) {
  const { audience } = await params;
  if (audience !== "local" && audience !== "guest") notFound();
  const local = audience === "local";
  const [places, catalog, nav, settings] = await Promise.all([
    local ? discovery() : publicPlaces().then(rows => rows.map(place => ({ place, articles: [] }))),
    getExperienceCatalog(), getNavigation(), getSiteSettings(),
  ]);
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
  const ideas = [
    { href: "/events", label: "Афиша и предложения событий" },
    { href: "/passport?version=child#versions", label: "С детьми · детский паспорт" },
    { href: "/passport#route", label: "Паспорт путешественника" },
    ...(local ? [{ href: "/explore/photos", label: "Город в фотографиях" }] : [
      { href: "/souvenirs", label: "Сувениры из Иркутска" },
      ...(settings.homeTopics.baikal.visible ? [{ href: "/#baikal", label: "Байкал из Иркутска" }] : []),
      { href: "/contact?intent=walk&sourceBlock=guest-program#lead-form", label: "Составить индивидуальную программу" },
    ]),
  ];
  return (
    <article data-sh-template="discover" className="mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-8">
      <header className="grid gap-8 pb-12 lg:grid-cols-2 lg:items-end">
        <div>
          <p className="type-eyebrow mb-5 text-muted-foreground">{local ? "Для иркутян" : "Для гостей города"}</p>
          <h1 className="type-page-title max-w-[16ch] text-balance leading-[1.12]!">{ru(title)}</h1>
        </div>
        <div>
          <p className="type-lead max-w-xl text-pretty">{ru(intro ?? (local
            ? "Посмотрите на привычные улицы через детали фасадов или выберите прогулку с Алёной. Что вам ближе сегодня?"
            : "Начните с исторического центра. Выберите экскурсию по времени или откройте на карте место, до которого хочется дойти самостоятельно."))}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {tours.some(e => e.filters.includes("1-2h")) && <Link className="sh-button sh-button--primary" href="/map?filter=1-2h">Прогулки на 1–2 часа</Link>}
            {(walks.length > 0 || places.length > 0) && <Link className="sh-button sh-button--secondary" href={walks.length ? "/map?filter=self-guided" : "#places"}>Самостоятельно</Link>}
          </div>
        </div>
      </header>
      {scenario?.body && <p className="mb-9 max-w-2xl whitespace-pre-line">{ru(scenario.body)}</p>}
      {selected.length > 0 && <section className="border-y border-border py-9">
        <h2 className="type-section-title mb-5">Подборка Алёны</h2>
        {selected.map(item => (
          <Link className="type-editorial block border-t border-border py-5 hover:text-baikal" key={item.href} href={item.href}>
            {ru(item.title)} →
          </Link>
        ))}
      </section>}
      {selected.length === 0 && !!tours.length && <section className="border-y border-border py-9">
        <h2 className="type-section-title mb-5">{local && choices.length ? "Необычные прогулки" : "С Алёной по городу"}</h2>
        {(choices.length ? choices : tours).slice(0, 3).map(e => (
          <Link className="grid items-center gap-3 border-t border-border py-5 hover:text-baikal md:grid-cols-[2fr_1fr]" key={e.href} href={e.href}>
            <span className="type-editorial">{ru(e.title)} →</span>
            <span className="text-sm text-muted-foreground">{e.durationLabel || (e.duration ? e.duration + " мин" : "")}</span>
          </Link>
        ))}
        <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href="/map?filter=guided">Все экскурсии с Алёной</Link>
      </section>}
      {places.length > 0 && <section id="places" className="scroll-mt-28 py-12">
        <h2 className="type-section-title mb-8">{local ? "Истории знакомых улиц" : "Достопримечательности"}</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {places.slice(0, 3).map(({ place, articles }) => {
            const image = place.photos?.[0]?.image;
            const story = local ? articles[0] : undefined;
            return <Link key={place.id} href={story ? "/explore/" + story.slug : "/places/" + place.slug}
              className="sh-place-card overflow-hidden rounded-[var(--sh-radius-card-a)] bg-card shadow-[var(--sh-shadow-card)]">
              {typeof image === "object" && image.url && <div className="relative aspect-[4/3]"><Image src={image.url} alt={image.alt || place.title} fill sizes="(max-width:767px) 100vw, 33vw" className="object-cover" /></div>}
              <h3 className="type-editorial p-5 leading-[1.18]!">{ru(story ? story.title : place.title.replace(" - ", "\u00a0- "))} →</h3>
              {story?.subtitle && <p className="e5-story-deck px-5 pb-5">{ru(story.subtitle)}</p>}
            </Link>;
          })}
        </div>
        {!places.length && <Link href="/explore">Открыть городские истории →</Link>}
      </section>}
      <section data-contact-options className="rounded-[var(--sh-radius-panel)] bg-card p-6 shadow-[var(--sh-shadow-card)] md:p-10">
        <h2 className="type-section-title mb-6">{local ? "Ещё идеи для выходных" : "Что ещё успеть"}</h2>
        {ideas.map(item => <Link className="block border-t border-border py-4 hover:underline" key={item.href} href={item.href}>{ru(item.label)} →</Link>)}
        {local && club && <a className="block border-t border-border py-4 hover:underline" href={club.href} target="_blank" rel="noopener noreferrer">{club.label} ↗</a>}
      </section>
    </article>
  );
}
