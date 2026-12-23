"use client";
import { PassportMediaSection } from "./passport-media";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { getPhotoLicenseHref } from "@/lib/photo-license";
import { formatPublicTextFields } from "@/lib/typography/russian";

import dynamic from "next/dynamic";
import { partnerDirections } from "@/lib/passport-map";
import { trackAnalyticsEvent } from "@/lib/analytics-events";

const PassportPartnerMap = dynamic(() => import("./passport-partner-map").then(m => m.PassportPartnerMap), {
  ssr: false, loading: () => <p role="status" className="mt-4">Загружаем карту…</p>,
});

type Story = { id: string; title: string; slug: string; excerpt: string; placeIds: string[]; image: string; imageAlt: string; published: boolean };
type Place = { publicHref?: string; id: string; title: string; slug: string; address: string; image: string; imageAlt: string };
type Route = { title: string; slug: string; description: string; image: string; published: boolean };
type PassportPage = { title: string; summary: string; description: string; rules: string; hero: string; heroAlt: string; heroAuthor: string; heroSourceUrl: string; heroLicenseText: string; purchaseText: string; purchaseUrl: string; routes: Route[]; places: Place[]; articles: Story[] };
export type PassportCategory = { id: string; name: string };
export type PassportPartner = { stampImage?: string; stampLocation?: string; openingHours?: string; latitude?: number; longitude?: number; id: string; name: string; status: string; categoryId: string; categoryName: string; description: string; address: string; adult: boolean; child: boolean; stampConditions: string; benefits: string; benefitConditions: string; url: string; logo: string; demo?: boolean };
export type PassportData = { project: PassportPage & { mediaCoverageEnabled?: boolean; mediaCoverage?: import("@/lib/passport-media").PassportMedia[] }; adult: PassportPage; child: PassportPage; hero: string; heroAlt: string; heroAuthor: string; heroSourceUrl: string; heroLicenseText: string; partners: PassportPartner[]; categories: PassportCategory[]; demoPartners?: PassportPartner[]; demoCategories?: PassportCategory[] };
type Version = "adult" | "child";
const licenseHref = getPhotoLicenseHref;
const containsEditorialProcessCopy = (value?: string | null) => Boolean(value && /редакцион|утвержд[её]н|требуют.{0,12}подтверждени|согласовани|(?:готов|добав|появ).{0,40}(?:согласован|подготов)|формируется/i.test(value));
function safeContactUrl(value: string): string | null {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; }
  catch { return null; }
}
function storyHref(story: Story): string {
  return story.published ? `/explore/${story.slug}` : `/admin/collections/articles/${story.id}`;
}

export function PassportExperience({ data, initialVersion, telegram, preview = true }: { telegram?: string; data: PassportData; initialVersion: Version; preview?: boolean }) {
  const [version, setVersion] = useState<Version>(initialVersion);
  const [catalogVersion, setCatalogVersion] = useState<"all" | Version>(initialVersion);
  const [category, setCategory] = useState("all");
  const [view, setView] = useState<"list" | "map">("list");
  const [query, setQuery] = useState("");
  const [demonstration, setDemonstration] = useState(false);
  const formattedData = useMemo(() => formatPublicTextFields(data), [data]);
  const selected = formattedData[version];
  const categories = useMemo(() => demonstration ? formattedData.demoCategories || [] : formattedData.categories, [demonstration, formattedData.demoCategories, formattedData.categories]);
  const partners = useMemo(() => demonstration ? formattedData.demoPartners || [] : formattedData.partners, [demonstration, formattedData.demoPartners, formattedData.partners]);
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("ru");
    return partners.filter((p) => (catalogVersion === "all" || p[catalogVersion]) && (category === "all" || p.categoryId === category) && (!term || `${p.name} ${p.address}`.toLocaleLowerCase("ru").includes(term)));
  }, [partners, catalogVersion, category, query]);
  const reset = () => { setCatalogVersion("all"); setCategory("all"); setQuery(""); };
  const setDemo = (value: boolean) => { setDemonstration(value); reset(); };
  const chooseVersion = (next: Version) => {
    if (next !== version) trackAnalyticsEvent("passport_version", { filter: next });
    setVersion(next);
    setCatalogVersion(next);
    setCategory("all");
    setQuery("");
    if (!preview) {
      const current = new URL(window.location.href);
      current.searchParams.set("version", next);
      window.history.replaceState(null, "", current.pathname + current.search + current.hash);
    }
  };
  const choosePartners = () => { setCatalogVersion(version); setCategory("all"); setQuery(""); };
  const hero = formattedData.project.hero || formattedData.hero;
  const contact = `/contact?intent=passport&passport=${version}&sourceBlock=${preview ? "passport-preview" : "passport"}#lead-form`;
  const isCanonicalTitle = formattedData.project.title.trim().replace(/\s+/g, " ") === "Паспорт путешественника";
  return (
    <div className="passport-atlas pt-20 sh-template" data-sh-template="passport">
      <section className="passport-hero mx-auto grid max-w-7xl gap-8 px-6 pb-14 pt-10 md:gap-12 lg:grid-cols-[.92fr_1.08fr] lg:items-center lg:gap-14 lg:px-8 lg:pb-16">
        <div className="max-w-2xl">
          <p className="type-eyebrow text-baikal">Авторский проект Алёны Ямщиковой · Иркутск</p>
          <h1 className={`type-page-title mt-6 ${isCanonicalTitle ? "" : "text-balance"}`}>
            {isCanonicalTitle ? <><span className="block">Паспорт</span><span className="block">путешественника</span></> : formattedData.project.title}
          </h1>
          <p className="type-lead mt-7 max-w-xl text-muted-foreground">{containsEditorialProcessCopy(formattedData.project.summary) ? "Физический паспорт дополняет прогулки по Иркутску. На сайте собраны городские места и истории для самостоятельного знакомства." : formattedData.project.summary || "Физический паспорт и городской путеводитель для тех, кто хочет открыть Иркутск внимательнее."}</p>
          <div className="passport-hero-actions mt-9 flex flex-wrap gap-x-4 gap-y-4"><a href="#versions" className="sh-button sh-button--primary">Выбрать паспорт</a><a href="#partners" className="sh-button sh-button--secondary">Где поставить печать</a></div>
        </div>
        <div className="passport-hero-image relative aspect-[4/3] overflow-hidden bg-muted sm:aspect-[5/4] lg:aspect-[5/4]">
          {hero ? <Image src={hero} alt={formattedData.project.hero ? formattedData.project.heroAlt || "Городская фотография Иркутска" : formattedData.heroAlt || "Городская фотография Иркутска"} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" /> : null}
          {hero && (formattedData.project.heroAuthor || formattedData.project.heroLicenseText || (!formattedData.project.hero && (formattedData.heroAuthor || formattedData.heroLicenseText))) && <div className="passport-hero-credit absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] bg-background/90 px-3 py-2 text-xs text-foreground">{formattedData.project.heroAuthor && (formattedData.project.heroSourceUrl ? <a className="underline underline-offset-2" href={formattedData.project.heroSourceUrl} target="_blank" rel="noreferrer">{formattedData.project.heroAuthor}</a> : formattedData.project.heroAuthor)}{formattedData.project.heroAuthor && formattedData.project.heroLicenseText && " · "}{formattedData.project.heroLicenseText && (licenseHref(formattedData.project.heroLicenseText) ? <a className="underline underline-offset-2" href={licenseHref(formattedData.project.heroLicenseText)} target="_blank" rel="license noreferrer">{formattedData.project.heroLicenseText}</a> : <span>{formattedData.project.heroLicenseText}</span>)}{!formattedData.project.hero && formattedData.heroAuthor && <a className="underline underline-offset-2" href={formattedData.heroSourceUrl} target="_blank" rel="noreferrer">{formattedData.heroAuthor}</a>}{!formattedData.project.hero && formattedData.heroLicenseText && <> · {licenseHref(formattedData.heroLicenseText) ? <a className="underline underline-offset-2" href={licenseHref(formattedData.heroLicenseText)} target="_blank" rel="license noreferrer">{formattedData.heroLicenseText}</a> : <span>{formattedData.heroLicenseText}</span>}</>}</div>}
          <span className="absolute left-3 top-3 bg-background/90 px-3 py-2 text-xs">Иркутск · авторский взгляд</span>
        </div>
      </section>
      <div className="passport-section-nav border-y border-border"><nav aria-label="Разделы паспорта" className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-6 py-1 text-sm lg:px-8"><a className="whitespace-nowrap" href="#about">О проекте</a><a className="whitespace-nowrap" href="#versions">Выбрать паспорт</a><a className="whitespace-nowrap" href="#partners">Печати</a><a className="whitespace-nowrap" href="#route">Маршрут</a><a className="whitespace-nowrap" href="#explore">Исследовать</a><a className="whitespace-nowrap" href="#buy">Где купить</a></nav></div>
      <section id="about" className="passport-about mx-auto grid max-w-7xl gap-5 px-6 py-14 md:grid-cols-[.62fr_1.38fr] lg:px-8 lg:py-20"><p className="type-eyebrow text-muted-foreground">01 / О проекте</p><div><h2 className="type-section-title max-w-2xl">Город, который хочется узнавать</h2><p className="type-lead mt-5 max-w-3xl text-muted-foreground">Физический паспорт задаёт повод выйти на прогулку, а цифровой путеводитель помогает заранее познакомиться с местами и городскими историями.</p><p className="type-body mt-4 max-w-3xl whitespace-pre-line text-muted-foreground">{containsEditorialProcessCopy(formattedData.project.description) ? "Сайт дополняет физический паспорт городскими местами и историями, помогая планировать самостоятельное знакомство с Иркутском." : formattedData.project.description || "Сайт дополняет физический паспорт, но не заменяет его."}</p></div></section>
      <section id="versions" className="passport-versions bg-card"><div className="mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20"><div className="grid gap-5 md:grid-cols-[.62fr_1.38fr]"><p className="type-eyebrow text-muted-foreground">02 / Выбор паспорта</p><div><h2 className="type-section-title">Путешествие начинается здесь</h2><p className="mt-4 max-w-2xl text-muted-foreground">Выберите взрослую или детскую версию. Актуальные правила использования и отметок уточняйте у Алёны.</p></div></div>
        <div role="group" aria-label="Версия паспорта" className="passport-version-tabs mt-9 grid grid-cols-2"><button type="button" aria-pressed={version === "adult"} onClick={() => chooseVersion("adult")} className={`min-h-14 px-4 py-4 text-left text-sm sm:text-base ${version === "adult" ? "text-baikal" : "text-muted-foreground"}`}>Взрослый паспорт</button><button type="button" aria-pressed={version === "child"} onClick={() => chooseVersion("child")} className={`min-h-14 px-4 py-4 text-left text-sm sm:text-base ${version === "child" ? "text-baikal" : "text-muted-foreground"}`}>Детский паспорт</button></div>
        <div className="passport-version-story grid gap-8 py-8 md:grid-cols-[1fr_1fr] md:gap-12"><div><p className="type-eyebrow text-baikal">{version === "adult" ? "Для взрослых" : "Для детей"}</p><h3 className="type-section-title mt-3">{selected.title || (version === "adult" ? "Взрослый паспорт" : "Детский паспорт")}</h3>{(!selected.summary || containsEditorialProcessCopy(selected.summary)) && (!selected.description || containsEditorialProcessCopy(selected.description)) && <p className="type-body mt-4 max-w-xl text-muted-foreground">{version === "child" ? "Выберите место вместе с ребёнком. На прогулке поищите необычные детали на фасадах и обсудите историю здания." : "Выберите места на маршруте и знакомьтесь с их историей в удобном темпе."}</p>}{selected.summary && !containsEditorialProcessCopy(selected.summary) && <p className="type-body mt-4 max-w-xl whitespace-pre-line text-muted-foreground">{selected.summary}</p>}{selected.description && !containsEditorialProcessCopy(selected.description) && <p className="type-body mt-3 max-w-xl whitespace-pre-line text-muted-foreground">{selected.description}</p>}</div><div className="passport-edition-details">{selected.hero && <><div className="passport-edition-image relative mb-3 aspect-[4/3] overflow-hidden bg-muted"><Image src={selected.hero} alt={selected.heroAlt || "Городская фотография Иркутска"} fill sizes="(max-width: 768px) 100vw, 600px" className="object-cover" /></div>{(selected.heroAuthor || selected.heroLicenseText) && <p className="mb-5 text-xs text-muted-foreground">{selected.heroAuthor && (selected.heroSourceUrl ? <a className="underline underline-offset-2" href={selected.heroSourceUrl} target="_blank" rel="noreferrer">{selected.heroAuthor}</a> : selected.heroAuthor)}{selected.heroAuthor && selected.heroLicenseText && " · "}{selected.heroLicenseText && (licenseHref(selected.heroLicenseText) ? <a className="underline underline-offset-2" href={licenseHref(selected.heroLicenseText)} target="_blank" rel="license noreferrer">{selected.heroLicenseText}</a> : <span>{selected.heroLicenseText}</span>)}</p>}</>}<h4 className="font-medium">Как пользоваться паспортом</h4><p className="mt-3 whitespace-pre-line text-muted-foreground">{containsEditorialProcessCopy(selected.rules) ? "Как получить паспорт и где поставить отметки, уточните у Алёны." : selected.rules || "Как получить паспорт и где поставить отметки, уточните у Алёны."}</p><div className="mt-6 flex flex-wrap gap-4"><a href="#buy" className="inline-flex min-h-11 items-center gap-2 border-b border-foreground text-sm">Как получить паспорт <ArrowRight size={15} /></a><a href="#route" className="inline-flex min-h-11 items-center gap-2 border-b border-foreground text-sm">Посмотреть места и прогулку <ArrowRight size={15} /></a><a href="#partners" onClick={choosePartners} className="inline-flex min-h-11 items-center gap-2 border-b border-foreground text-sm">{partners.length ? "Подходящие партнёры" : "Где получить отметку"} <ArrowRight size={15} /></a></div></div></div>
      </div></section>
      <section id="partners" className="bg-baikal text-white"><div className="mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-16"><div className="grid gap-5 md:grid-cols-[1fr_2fr]"><p className="type-eyebrow text-white/80">Партнёры паспорта</p><div><h2 className="type-section-title">Где поставить печать</h2><p className="mt-6 max-w-2xl leading-relaxed text-white/75">{partners.length ? "Выберите точку, проверьте условия и возьмите физический паспорт с собой." : "Когда условия будут подтверждены, здесь появятся точки, где можно поставить печать."}</p></div></div>
        {preview && (formattedData.demoPartners?.length || formattedData.demoCategories?.length) ? <><div className="mt-12 flex flex-wrap items-center gap-4 border-y border-white/25 py-4 text-sm"><span>Состояние просмотра:</span><button type="button" onClick={() => setDemo(false)} aria-pressed={!demonstration} className={`min-h-11 border-b ${!demonstration ? "border-white" : "border-transparent text-white/65"}`}>Реальный реестр</button><button type="button" onClick={() => setDemo(true)} aria-pressed={demonstration} className={`min-h-11 border-b ${demonstration ? "border-white" : "border-transparent text-white/65"}`}>Демонстрация</button></div>{demonstration && <p className="mt-5 text-sm text-white/80">Тестовые организации: не являются партнёрами проекта.</p>}</> : null}
        {(partners.length > 0 || preview) && <><div className="mt-8 grid gap-4 md:grid-cols-3"><label className="block text-sm">Версия паспорта<select value={catalogVersion} onChange={(e) => setCatalogVersion(e.target.value as "all" | Version)} className="mt-2 min-h-12 w-full border border-white/40 bg-baikal px-3 text-white"><option value="all">Все версии</option><option value="adult">Взрослый</option><option value="child">Детский</option></select></label><label className="block text-sm">Категория<select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-2 min-h-12 w-full border border-white/40 bg-baikal px-3 text-white"><option value="all">Все категории</option>{categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label className="block text-sm">Поиск по названию или адресу<span className="relative mt-2 block"><Search size={17} className="absolute left-3 top-4" aria-hidden="true" /><input value={query} onChange={(e) => setQuery(e.target.value)} className="min-h-12 w-full border border-white/40 bg-transparent pl-10 pr-3 text-white placeholder:text-white/60" placeholder="Название или адрес" /></span></label></div><div className="mt-5 flex items-center justify-between text-sm"><span aria-live="polite">{filtered.length ? `Найдено: ${filtered.length}` : ""}</span><button onClick={reset} className="min-h-11 border-b border-white/60">Сбросить фильтры</button></div></>}
        {partners.length > 0 && (
          <div className="mt-4 flex gap-2" role="group" aria-label="Вид каталога">
            {(["list", "map"] as const).map(mode => (
              <button key={mode} type="button" aria-pressed={view === mode} onClick={() => { if (view !== mode) trackAnalyticsEvent("passport_catalog", { filter: mode }); setView(mode); }}
                className={`min-h-11 rounded-lg border px-4 ${view === mode ? "border-white bg-white text-baikal" : "border-white/60"}`}>
                {mode === "list" ? "Список" : "Карта"}
              </button>
            ))}
          </div>
        )}
        {filtered.length > 0 && view === "map" && <PassportPartnerMap partners={filtered} />}
        {filtered.length ? <div className="mt-5 border-t border-white/25">{filtered.map(p => {
          const directions = partnerDirections(p);
          return <article id={`stamp-${p.id}`} key={p.id} className="sh-partner-point grid scroll-mt-24 gap-3 border-b border-white/25 py-5 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 items-start gap-4">
              {p.stampImage && <Image src={p.stampImage} alt={`Печать «${p.name}»`} width={64} height={64}
                className="h-16 w-16 shrink-0 rounded-[var(--sh-radius-control-a)] bg-white object-contain p-1" />}
              <div className="min-w-0">
                <p className="text-sm text-white/80">{[p.categoryName, preview && (p.demo ? "Демонстрация" : p.status !== "published" ? "Черновик" : "")].filter(Boolean).join(" · ")}</p>
                <h3 className="type-editorial mt-1 break-words">{p.name}</h3>
                {p.address && <p className="mt-1 text-sm text-white/90">{p.address}</p>}
                {p.openingHours && <p className="mt-1 text-sm text-white/90">Часы работы · {p.openingHours}</p>}
                <details className="mt-1" onToggle={event => { if (event.currentTarget.open) trackAnalyticsEvent("passport_catalog", { cta: "details" }); }}>
                  <summary className="sh-context-action cursor-pointer underline">Условия получения печати <span className="sh-disclosure-icon" aria-hidden="true">⌄</span></summary>
                  <div className="max-w-2xl space-y-2 pb-2 text-sm leading-relaxed">
                    {p.stampLocation && <p><strong>Где поставить</strong> · {p.stampLocation}</p>}
                    <p className="whitespace-pre-line">{p.stampConditions || "Условия пока не опубликованы."}</p>
                    <p>{p.adult && p.child ? "Обе версии паспорта" : p.adult ? "Взрослый паспорт" : p.child ? "Детский паспорт" : "Подходящая версия пока не указана"}</p>
                    {p.description && <p>{p.description}</p>}
                    {p.benefits && <p>{p.benefits} {p.benefitConditions}</p>}
                    {safeContactUrl(p.url) && <a className="inline-flex min-h-11 items-center underline" href={safeContactUrl(p.url)!} target="_blank" rel="noopener noreferrer">Сайт партнёра</a>}
                  </div>
                </details>
              </div>
            </div>
            {directions && <a className="sh-context-action self-start underline" href={directions} onClick={() => trackAnalyticsEvent("passport_catalog", { cta: "directions" })} target="_blank" rel="noopener noreferrer">Построить маршрут <ArrowUpRight size={15} className="ml-1" /></a>}
          </article>;
        })}</div> : <div className="mt-6 border-t border-white/25 py-10"><h3 className="text-lg">{partners.length ? "По этим условиям ничего не найдено" : "Список организаций пока не опубликован"}</h3><p className="mt-3 max-w-xl text-white/70">{partners.length ? "Попробуйте изменить запрос или сбросить фильтры." : "Уточните у Алёны, где можно поставить печать. Для городских площадок есть отдельная заявка на участие."}</p>{!partners.length && !preview && <Link href={`/contact?intent=passport&passport=${version}&sourceBlock=passport-stamps#lead-form`} className="mr-5 mt-5 inline-flex min-h-11 items-center border-b border-white text-sm">Уточнить, где поставить печать</Link>}{!partners.length && !preview && <Link href="/business?taskType=partner_program&sourceBlock=passport-partnership&sourceTitle=Паспорт+путешественника#business-form" className="mt-5 inline-flex min-h-11 items-center border-b border-white text-sm">Предложить участие организации <ArrowRight size={15} /></Link>}</div>}
      </div></section>
      <section id="route" className="passport-route-section mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20"><div className="passport-route-heading grid gap-4 md:grid-cols-[.62fr_1.38fr]"><div><p className="type-eyebrow text-muted-foreground">03 / Маршрут путешественника</p><p className="mt-3 text-sm text-baikal">{version === "adult" ? "Взрослый паспорт" : "Детский паспорт"}</p></div><div><h2 className="type-section-title">В своём ритме, по городу</h2><p className="mt-4 max-w-3xl text-muted-foreground">Подборка мест и историй - для самостоятельного знакомства с городом. Обязательная последовательность прохождения не задаётся.</p></div></div>
        {selected.routes.length > 0 && <ol className="passport-route-list mt-8 border-t border-border">{selected.routes.map((route) => <li key={route.slug} className="grid gap-4 border-b border-border py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"><span className="text-sm text-muted-foreground">Маршрут</span><div className="min-w-0">{route.image && <div className="relative mb-4 aspect-[16/9] max-w-2xl overflow-hidden bg-muted"><Image src={route.image} alt={`Фотография маршрута: ${route.title}`} fill sizes="(max-width: 768px) 100vw, 720px" className="object-cover" /></div>}<h3 className="type-editorial">{route.title}</h3>{route.description && <p className="mt-2 max-w-3xl text-muted-foreground">{route.description}</p>}{route.published && route.slug ? <Link href={`/map/${route.slug}`} className="mt-3 inline-block border-b border-foreground text-sm">Подробнее о маршруте</Link> : <p className="mt-3 text-sm text-muted-foreground">Подробная страница пока недоступна.</p>}</div></li>)}</ol>}
        {selected.places.length > 0 ? <div className="passport-place-list mt-9"><h3 className="type-editorial mb-5">Места для знакомства с городом</h3><div className="passport-place-grid">{selected.places.map((place) => <article key={place.slug} className="passport-place-card">{place.image && <div className="passport-place-image relative aspect-[4/3] overflow-hidden bg-muted"><Image src={place.image} alt={place.imageAlt} fill sizes="(max-width: 767px) 100vw, (max-width: 1100px) 45vw, 360px" className="object-cover" /></div>}<div className="passport-place-copy"><h4 className="type-editorial">{!preview && place.publicHref ? <Link href={place.publicHref}>{place.title} →</Link> : place.title}</h4>{place.address && <p className="mt-2 text-sm text-muted-foreground">{place.address}</p>}{selected.articles.filter((article) => article.placeIds.includes(place.id)).map((article) => <Link key={article.slug} href={storyHref(article)} className="passport-place-story">{article.title}<ArrowRight size={14} aria-hidden="true" /></Link>)}</div></article>)}</div></div> : null}
        {selected.routes.length + selected.places.length === 0 && <div className="passport-route-empty mt-8"><p className="font-medium">Места и прогулки</p><p className="mt-2 text-sm text-muted-foreground">Список мест для этой версии пока не опубликован. Условия получения отметок уточняйте у Алёны.</p></div>}
        <a href={selected.articles.length ? "#explore" : "/explore"} className="mt-7 inline-flex min-h-11 items-center gap-2 border-b border-foreground text-sm">Истории об Иркутске <ArrowRight size={15} /></a></section>
      <section id="explore" className="passport-stories mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20"><div className="grid gap-4 md:grid-cols-[.62fr_1.38fr]"><p className="type-eyebrow text-muted-foreground">05 / Исследовать Иркутск</p><div><h2 className="type-section-title">У каждого места есть история</h2><p className="mt-4 max-w-3xl text-muted-foreground">Здесь собраны опубликованные истории об Иркутске, связанные с местами и прогулками.</p></div></div>{selected.articles.length ? <div className="passport-story-grid mt-8">{selected.articles.map((a) => <article className="passport-story-card" key={a.slug}>{a.image && <div className="passport-story-image relative aspect-[16/10] overflow-hidden bg-muted"><Image src={a.image} alt={a.imageAlt} fill sizes="(max-width: 767px) 100vw, (max-width: 1100px) 45vw, 360px" className="object-cover" /></div>}<div className="passport-story-copy"><h3 className="type-editorial">{a.title}</h3>{a.excerpt && <p className="mt-3 text-muted-foreground">{a.excerpt}</p>}{a.slug && <Link href={storyHref(a)} className="mt-4 inline-flex min-h-10 items-center gap-2 border-b border-foreground text-sm">Читать историю <ArrowRight size={14} aria-hidden="true" /></Link>}</div></article>)}</div> : <p className="mt-8 border-y border-border py-6 text-sm text-muted-foreground">Для этой версии пока нет связанных материалов.</p>}<Link href="/explore" className="mt-7 inline-flex min-h-11 items-center gap-2 border-b border-foreground text-sm">Все городские истории <ArrowRight size={15} /></Link></section>
      <PassportMediaSection enabled={data.project.mediaCoverageEnabled === true} items={data.project.mediaCoverage || []} />
      <section id="buy" className="bg-card"><div className="mx-auto grid max-w-7xl gap-10 px-6 py-20 md:grid-cols-2 lg:px-8 lg:py-28"><div><p className="type-eyebrow text-muted-foreground">06 / Как приобрести</p><h2 className="type-section-title mt-5">О паспорте - у Алёны</h2><p className="mt-6 max-w-lg text-muted-foreground">{(!containsEditorialProcessCopy(selected.purchaseText) && selected.purchaseText) || "Уточнить возможность приобретения паспорта и актуальные условия можно напрямую у Алёны."}</p><div className="mt-7 flex flex-wrap gap-5"><Link href={contact} className="inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background">Узнать, как приобрести паспорт <ArrowRight size={15} /></Link>{safeContactUrl(selected.purchaseUrl) && <a href={safeContactUrl(selected.purchaseUrl)!} className="inline-flex min-h-12 items-center border-b border-foreground text-sm">Связаться</a>}{telegram && <a href={telegram} className="inline-flex min-h-12 items-center border-b border-foreground text-sm">Канал Telegram</a>}</div></div><div className="border-t border-border pt-8 md:border-l md:border-t-0 md:pl-12 md:pt-0"><p className="type-eyebrow text-muted-foreground">Сотрудничество</p><h3 className="type-editorial mt-5">Для городских организаций</h3><p className="mt-5 max-w-lg text-muted-foreground">Представителям городских площадок можно связаться с Алёной, чтобы обсудить возможное участие.</p><Link href="/business?taskType=partner_program&sourceBlock=passport-partnership&sourceTitle=Паспорт+путешественника#business-form" className="mt-7 inline-flex min-h-12 items-center gap-2 border-b border-foreground text-sm">Предложить участие организации <ArrowRight size={15} /></Link></div></div></section>
    </div>
  );
}
