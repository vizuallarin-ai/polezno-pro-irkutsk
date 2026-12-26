"use client";
import { ManagedText } from "@/components/cms/managed-text";
import { PhotoCredit } from "@/components/visual/photo-credit";

import { PassportGallery } from "./passport-gallery";
import type { GalleryAsset } from "@/lib/passport-gallery";
import { PassportMediaSection } from "./passport-media";
import { compactPassportPlaces } from "@/lib/passport-edition-places";
import styles from "./passport-actions.module.css";

import { useMemo, useState } from "react";
import Link from "next/link";
import { SocialIconLink } from "@/components/contact/social-icon-link";
import type { SocialContactLink } from "@/lib/social-contact";
import { PassportPartnershipEntry } from "./passport-partnership-entry";
import { passportPartnerFormHref } from "@/lib/business-form-href";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { formatPublicTextFields, formatRussianText } from "@/lib/typography/russian";

import dynamic from "next/dynamic";
import { partnerDirections } from "@/lib/passport-map";
import { trackAnalyticsEvent } from "@/lib/analytics-events";

const PassportPartnerMap = dynamic(() => import("./passport-partner-map").then(m => m.PassportPartnerMap), {
  ssr: false, loading: () => <p role="status" className="mt-4">Загружаем карту…</p>,
});

type Story = { id: string; title: string; subtitle?: string; slug: string; excerpt: string; placeIds: string[]; image: string; imageAlt: string; published: boolean };
type Place = { publicHref?: string; id: string; title: string; slug: string; address: string; image: string; imageAlt: string };
type Route = { title: string; slug: string; description: string; image: string; published: boolean };
type PassportPage = { gallery?: GalleryAsset[]; title: string; summary: string; description: string; rules: string; hero: string; heroAlt: string; heroAuthor: string; heroSourceUrl: string; heroLicenseText: string; purchaseText: string; purchaseUrl: string; routes: Route[]; places: Place[]; articles: Story[] };
export type PassportCategory = { id: string; name: string };
export type PassportPartner = { stampImage?: string; stampLocation?: string; openingHours?: string; latitude?: number; longitude?: number; id: string; name: string; status: string; categoryId: string; categoryName: string; description: string; address: string; adult: boolean; child: boolean; stampConditions: string; benefits: string; benefitConditions: string; url: string; logo: string; demo?: boolean };
export type PassportData = { project: PassportPage & { mediaCoverageEnabled?: boolean; mediaCoverage?: import("@/lib/passport-media").PassportMedia[] }; adult: PassportPage; child: PassportPage; hero: string; heroAlt: string; heroAuthor: string; heroSourceUrl: string; heroLicenseText: string; partners: PassportPartner[]; categories: PassportCategory[]; demoPartners?: PassportPartner[]; demoCategories?: PassportCategory[] };
type Version = "adult" | "child";
const primaryAction = "sh-button sh-button--primary";
const secondaryAction = "sh-button sh-button--secondary";
const onDarkAction = "sh-button cta-on-dark-primary";
const onDarkSecondaryAction = "sh-button cta-on-dark-secondary";
const containsEditorialProcessCopy = (value?: string | null) => Boolean(value && /редакцион|утвержд[её]н|требуют.{0,12}подтверждени|согласовани|(?:готов|добав|появ).{0,40}(?:согласован|подготов)|формируется/i.test(value));
function safeContactUrl(value: string): string | null {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; }
  catch { return null; }
}


export function PassportExperience({ data, initialVersion, socials = [], socialDisclaimer, preview = true }: { socials?: SocialContactLink[]; socialDisclaimer?:string; data: PassportData; initialVersion: Version; preview?: boolean }) {
  const [version, setVersion] = useState<Version>(initialVersion);
  const [catalogVersion, setCatalogVersion] = useState<"all" | Version>(initialVersion);
  const [category, setCategory] = useState("all");
  const [view, setView] = useState<"list" | "map">("list");
  const [query, setQuery] = useState("");
  const [demonstration, setDemonstration] = useState(false);
  const formattedData = useMemo(() => formatPublicTextFields(data), [data]);
  const selected = formattedData[version];
  const editionPlaces = compactPassportPlaces(selected.places, version, preview);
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
  const productHero = formattedData.adult.gallery?.[0];
  const hero = productHero?.url || formattedData.project.hero || formattedData.hero;
  const contact = `/contact?intent=passport&passport=${version}&sourceBlock=${preview ? "passport-preview" : "passport"}#lead-form`;
  const isCanonicalTitle = !formattedData.project.title.includes("\n") && formattedData.project.title.trim().replace(/\s+/g, " ") === "Паспорт путешественника";
  return (
    <div className={`passport-atlas pt-20 sh-template ${styles.atlas}`} data-sh-template="passport">
      <section className="passport-hero mx-auto grid max-w-7xl gap-8 px-6 pb-14 pt-10 md:gap-12 lg:grid-cols-[.92fr_1.08fr] lg:items-center lg:gap-14 lg:px-8 lg:pb-16">
        <div className="max-w-2xl">
          <p className="type-eyebrow text-baikal"><ManagedText field="passport_passportexperi_01" /></p>
          <h1 className={`type-page-title mt-6 ${isCanonicalTitle ? "" : "text-balance"}`}>
            {isCanonicalTitle ? <><span className="block">Паспорт</span><span className="block">путешественника</span></> : formattedData.project.title}
          </h1>
          <p className="type-lead mt-7 max-w-xl text-muted-foreground">{containsEditorialProcessCopy(formattedData.project.summary) ? "Физический паспорт дополняет прогулки по Иркутску. На сайте собраны городские места и истории для самостоятельного знакомства." : formattedData.project.summary || "Физический паспорт и городской путеводитель для тех, кто хочет открыть Иркутск внимательнее."}</p>
          <div className="passport-hero-actions mt-9 flex flex-wrap gap-x-4 gap-y-4"><a href="#versions" className="sh-button sh-button--primary">Выбрать паспорт</a><a href="#partners" className="sh-button sh-button--secondary">Где поставить печать</a></div>
          <PassportPartnershipEntry />
        </div>
        <div className={`passport-hero-image relative overflow-hidden bg-muted ${productHero ? "aspect-video" : "aspect-[4/3] sm:aspect-[5/4] lg:aspect-[5/4]"}`}>
          {hero ? <Image src={hero} alt={productHero?.alt || (formattedData.project.hero ? formattedData.project.heroAlt || "Городская фотография Иркутска" : formattedData.heroAlt || "Городская фотография Иркутска")} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className={productHero ? "object-contain" : "object-cover"} /> : null}
          {hero && !productHero && <PhotoCredit className="photo-credit-overlay" author={formattedData.project.hero ? formattedData.project.heroAuthor : formattedData.heroAuthor}
            sourceUrl={formattedData.project.hero ? formattedData.project.heroSourceUrl : formattedData.heroSourceUrl} license={formattedData.project.hero ? formattedData.project.heroLicenseText : formattedData.heroLicenseText}
            modification={(formattedData.project.hero ? formattedData.project.heroLicenseText : formattedData.heroLicenseText) ? "Изображение кадрировано для отображения на сайте." : undefined} />}
          {!productHero && <span className="absolute left-3 top-3 bg-background/90 px-3 py-2 text-xs">Иркутск · авторский взгляд</span>}
        </div>
      </section>
      <div className={`passport-section-nav border-y border-border ${styles.sectionNav}`}><nav aria-label="Разделы паспорта" className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-6 py-1 text-sm lg:px-8"><a className="whitespace-nowrap" href="#about">О проекте</a><a className="whitespace-nowrap" href="#inside">Что внутри</a><a className="whitespace-nowrap" href="#versions">Выбрать паспорт</a><a className="whitespace-nowrap" href="#partners">Печати</a><a className="whitespace-nowrap" href="#route">Маршрут</a><a className="whitespace-nowrap" href="#how">Как это работает</a><a className="whitespace-nowrap" href="#buy">Где купить</a></nav></div>
      <section id="about" className="passport-about mx-auto grid max-w-7xl gap-5 px-6 py-14 md:grid-cols-[.62fr_1.38fr] lg:px-8 lg:py-20"><p className="type-eyebrow text-muted-foreground"><ManagedText field="passport_passportexperi_02" /></p><div><h2 className="type-section-title max-w-2xl"><ManagedText field="passport_passportexperi_03" /></h2><p className="type-lead mt-5 max-w-3xl text-muted-foreground"><ManagedText field="passport_passportexperi_04" /></p><p className="type-body mt-4 max-w-3xl whitespace-pre-line text-muted-foreground">{containsEditorialProcessCopy(formattedData.project.description) ? formatRussianText("Сайт дополняет физический паспорт городскими местами и историями, помогая планировать самостоятельное знакомство с Иркутском.") : formattedData.project.description || "Сайт дополняет физический паспорт, но не заменяет его."}</p></div></section>
      <section id="inside" className="border-y border-border bg-card/50"><div className="mx-auto grid max-w-7xl gap-5 px-6 py-12 md:grid-cols-[.62fr_1.38fr] lg:px-8"><p className="type-eyebrow text-baikal">Что внутри</p><div><h2 className="type-section-title">Не просто сувенир, а память о прогулках</h2><p className="mt-4 max-w-3xl text-muted-foreground">Авторский паспорт объединяет знакомство с городом, карту, чек-лист впечатлений, страницы для печатей и заметок. На сайте можно заранее выбрать прогулку и уточнить правила. Физический паспорт остаётся самостоятельным изданием.</p><p className="mt-4 max-w-3xl text-muted-foreground">Для Иркутска это возможность внимательнее увидеть привычные улицы, познакомить гостей с местной историей и сохранить личные открытия.</p></div></div></section>
      <section id="how" className="mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20"><p className="type-eyebrow text-baikal">Как это работает</p><h2 className="type-section-title mt-3 max-w-3xl">Город становится личной коллекцией открытий</h2><p className="type-lead mt-5 max-w-3xl text-muted-foreground">Физический паспорт помогает замечать детали, планировать прогулки и хранить впечатления. Печати - часть опыта, а не обязательное условие знакомства с городом.</p><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[["Познакомиться с паспортом","Посмотрите, что внутри и уточните действующие условия получения."],["Выбрать прогулку","Найдите маршрут и интересные места на карте города."],["Посетить место","Познакомьтесь с его историей и обратите внимание на детали."],["Уточнить правила","Проверьте актуальные условия у выбранной точки."],["Получить печать","При соблюдении правил точки отметьте визит в физическом паспорте."],["Продолжить открывать город","Храните впечатления и выбирайте следующие прогулки."]].map(([title,description])=><article key={title} className="rounded-xl border border-border bg-card p-5"><h3 className="text-lg font-medium">{title}</h3><p className="mt-2 text-sm text-muted-foreground">{description}</p></article>)}</div></section>

      <section id="versions" className="passport-versions bg-card"><div className="mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20"><div className="grid gap-5 md:grid-cols-[.62fr_1.38fr]"><p className="type-eyebrow text-muted-foreground"><ManagedText field="passport_passportexperi_05" /></p><div><h2 className="type-section-title"><ManagedText field="passport_passportexperi_06" /></h2><p className="mt-4 max-w-2xl text-muted-foreground"><ManagedText field="passport_passportexperi_07" /></p></div></div>
        <div role="group" aria-label="Версия паспорта" className="passport-version-tabs mt-9 grid grid-cols-2"><button type="button" aria-pressed={version === "adult"} onClick={() => chooseVersion("adult")} className={`min-h-14 px-4 py-4 text-left text-sm sm:text-base ${version === "adult" ? "text-baikal" : "text-muted-foreground"}`}>Взрослый паспорт</button><button type="button" aria-pressed={version === "child"} onClick={() => chooseVersion("child")} className={`min-h-14 px-4 py-4 text-left text-sm sm:text-base ${version === "child" ? "text-baikal" : "text-muted-foreground"}`}>Детский паспорт</button></div>
        {version==="child"?<div className="grid min-h-[14rem] place-items-center rounded-xl border border-border bg-muted/25 p-8 text-center"><div><p className="type-eyebrow text-baikal">Скоро</p><h3 className="type-section-title mt-3">Детский паспорт готовится к выпуску.</h3><p className="mt-4 text-muted-foreground">Скоро покажем его подробнее.</p></div></div>:<div className="passport-version-story grid gap-8 py-8 md:grid-cols-[1fr_1fr] md:gap-12"><div><p className="type-eyebrow text-baikal">{version === "adult" ? <ManagedText field="passport_passportexperi_08" /> : <ManagedText field="passport_passportexperi_09" />}</p><h3 className="type-section-title mt-3">{selected.title || (version === "adult" ? "Взрослый паспорт" : "Детский паспорт")}</h3>{(!selected.summary || containsEditorialProcessCopy(selected.summary)) && (!selected.description || containsEditorialProcessCopy(selected.description)) && <p className="type-body mt-4 max-w-xl text-muted-foreground">{formatRussianText("Выберите места на маршруте и знакомьтесь с их историей в удобном темпе.")}</p>}{selected.summary && !containsEditorialProcessCopy(selected.summary) && <p className="type-body mt-4 max-w-xl whitespace-pre-line text-muted-foreground">{selected.summary}</p>}{selected.description && !containsEditorialProcessCopy(selected.description) && <p className="type-body mt-3 max-w-xl whitespace-pre-line text-muted-foreground">{selected.description}</p>}</div><div className="passport-edition-details"><PassportGallery items={selected.gallery||[]}/><p className="mt-4 type-body text-muted-foreground">В паспорте - страницы для впечатлений и печатей. Виды печатей: посвящённые городским достопримечательностям и связанные с учреждениями или брендами. Наличие и условия уточняйте у конкретной точки.</p><h4 className="font-medium"><ManagedText field="passport_passportexperi_10" /></h4><p className="mt-3 whitespace-pre-line text-muted-foreground">{containsEditorialProcessCopy(selected.rules) ? "Как получить паспорт и где поставить отметки, уточните у Алёны." : selected.rules || "Как получить паспорт и где поставить отметки, уточните у Алёны."}</p><div className={styles.guideActions}><a href="#buy" className={primaryAction}>Как получить паспорт <ArrowRight size={15} /></a><a href="#route" className={secondaryAction}>{formatRussianText("Посмотреть места и прогулку")} <ArrowRight size={15} /></a><a href="#partners" onClick={choosePartners} className={secondaryAction}>{partners.length ? "Подходящие партнёры" : "Где получить отметку"} <ArrowRight size={15} /></a></div></div></div>}
      </div></section>
      <section id="partners" className="bg-brand-deep text-white"><div className="mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-16"><div className="grid gap-5 md:grid-cols-[1fr_2fr]"><p className="type-eyebrow text-white"><ManagedText field="passport_passportexperi_11" /></p><div><h2 className="type-section-title"><ManagedText field="passport_passportexperi_12" /></h2><p className="mt-6 max-w-2xl leading-relaxed text-white/75">{partners.length ? <ManagedText field="passport_passportexperi_13" /> : <ManagedText field="passport_passportexperi_14" />}</p></div></div>
        {preview && (formattedData.demoPartners?.length || formattedData.demoCategories?.length) ? <><div className="mt-12 flex flex-wrap items-center gap-4 border-y border-white/25 py-4 text-sm"><span>Состояние просмотра:</span><button type="button" onClick={() => setDemo(false)} aria-pressed={!demonstration} className={`min-h-11 border-b ${!demonstration ? "border-white" : "border-transparent text-white/65"}`}>Реальный реестр</button><button type="button" onClick={() => setDemo(true)} aria-pressed={demonstration} className={`min-h-11 border-b ${demonstration ? "border-white" : "border-transparent text-white/65"}`}>Демонстрация</button></div>{demonstration && <p className="mt-5 text-sm text-white">Тестовые организации: не являются партнёрами проекта.</p>}</> : null}
        {(partners.length > 0 || preview) && <><div className="mt-8 grid gap-4 md:grid-cols-3"><label className="block text-sm">Версия паспорта<select value={catalogVersion} onChange={(e) => setCatalogVersion(e.target.value as "all" | Version)} className="mt-2 min-h-12 w-full border border-white/60 bg-brand-deep px-3 text-white"><option value="all">Все версии</option><option value="adult">Взрослый</option><option value="child">Детский</option></select></label><label className="block text-sm">Категория<select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-2 min-h-12 w-full border border-white/60 bg-brand-deep px-3 text-white"><option value="all">Все категории</option>{categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label className="block text-sm">Поиск по названию или адресу<span className="relative mt-2 block"><Search size={17} className="absolute left-3 top-4" aria-hidden="true" /><input value={query} onChange={(e) => setQuery(e.target.value)} className="min-h-12 w-full border border-white/40 bg-transparent pl-10 pr-3 text-white placeholder:text-white/85" placeholder="Название или адрес" /></span></label></div><div className="mt-5 flex items-center justify-between text-sm"><span aria-live="polite">{filtered.length ? `Найдено: ${filtered.length}` : ""}</span><button onClick={reset} className={`${onDarkSecondaryAction} max-w-full px-3! py-2! focus-visible:outline-white!`}>Сбросить фильтры</button></div></>}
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
                <p className="text-sm text-white">{[p.categoryName, preview && (p.demo ? "Демонстрация" : p.status !== "published" ? "Черновик" : "")].filter(Boolean).join(" · ")}</p>
                <h3 className="type-editorial mt-1 break-words">{p.name}</h3>
                {p.address && <p className="mt-1 text-sm text-white/90">{p.address}</p>}
                {p.openingHours && <p className="mt-1 text-sm text-white/90">Часы работы · {p.openingHours}</p>}
                <details className="mt-1" onToggle={event => { if (event.currentTarget.open) trackAnalyticsEvent("passport_catalog", { cta: "details" }); }}>
                  <summary className={`${onDarkSecondaryAction} cursor-pointer min-w-0 max-w-full px-3! py-2! focus-visible:outline-white!`}>Условия получения печати <span className="sh-disclosure-icon" aria-hidden="true">⌄</span></summary>
                  <div className="max-w-2xl space-y-2 pb-2 text-sm leading-relaxed">
                    {p.stampLocation && <p><strong>Где поставить</strong> · {p.stampLocation}</p>}
                    <p className="whitespace-pre-line">{p.stampConditions || "Условия пока не опубликованы."}</p>
                    <p>{p.adult && p.child ? "Обе версии паспорта" : p.adult ? "Взрослый паспорт" : p.child ? "Детский паспорт" : "Подходящая версия пока не указана"}</p>
                    {p.description && <p>{p.description}</p>}
                    {p.benefits && <p>{p.benefits} {p.benefitConditions}</p>}
                    {safeContactUrl(p.url) && <a className={`${onDarkSecondaryAction} max-w-full px-3! py-2! focus-visible:outline-white!`} href={safeContactUrl(p.url)!} target="_blank" rel="noopener noreferrer">Сайт партнёра</a>}
                  </div>
                </details>
              </div>
            </div>
            {directions && <a className={`${onDarkSecondaryAction} self-start max-w-full px-3! py-2! focus-visible:outline-white!`} href={directions} onClick={() => trackAnalyticsEvent("passport_catalog", { cta: "directions" })} target="_blank" rel="noopener noreferrer">Построить маршрут <ArrowUpRight size={15} className="ml-1" data-ui-icon aria-hidden="true" /></a>}
          </article>;
        })}</div> : <div className="mt-6 border-t border-white/25 py-10"><h3 className="text-lg">{partners.length ? <ManagedText field="passport_passportexperi_15" /> : <ManagedText field="passport_passportexperi_16" />}</h3><p className="mt-3 max-w-xl text-white/70">{partners.length ? <ManagedText field="passport_passportexperi_17" /> : <ManagedText field="passport_passportexperi_18" />}</p>{!partners.length && !preview && <div className={styles.actions}><Link href={`/contact?intent=passport&passport=${version}&sourceBlock=passport-stamps#lead-form`} className={onDarkAction}>Уточнить, где поставить печать</Link><Link href={passportPartnerFormHref()} className={onDarkSecondaryAction}>Предложить участие организации <ArrowRight size={15} /></Link></div>}</div>}
      </div></section>
      <section id="route" className="mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20" aria-labelledby="passport-route-title">
        <p className="type-eyebrow text-baikal">Паспорт и город</p>
        <h2 id="passport-route-title" className="type-section-title mt-3 max-w-3xl">Выбирайте прогулку по Иркутску</h2>
        <p className="mt-4 max-w-3xl text-muted-foreground">Паспорт дополняет путешествие, а на карте собраны маршруты и места для самостоятельного знакомства с городом. Печати имеют отдельные условия, уточняйте их перед визитом.</p>
        {editionPlaces.length > 0 && (
          <div className="mt-7" data-edition-places>
            <h3 id="passport-edition-places-title" className="type-editorial"><ManagedText field="passport_passportexperi_22" /></h3>
            <ul aria-labelledby="passport-edition-places-title" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {editionPlaces.map(place => (
                <li key={place.id} className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-4 text-left" data-edition-place-id={place.id}>
                  {place.href ? <Link className="flex min-h-11 items-start font-medium [overflow-wrap:anywhere] text-baikal underline underline-offset-4" href={place.href}>{place.title}</Link> : <p className="flex min-h-11 items-start font-medium [overflow-wrap:anywhere]">{place.title}</p>}
                  {place.address && <p className="text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{place.address}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6"><Link href="/map" className={primaryAction}>К маршрутам <ArrowRight size={15}/></Link></div>
      </section>
      <PassportMediaSection enabled={data.project.mediaCoverageEnabled === true} items={data.project.mediaCoverage || []} />
      <section id="buy" className="bg-card"><div className="mx-auto grid max-w-7xl gap-10 px-6 py-20 md:grid-cols-2 lg:px-8 lg:py-28"><div><p className="type-eyebrow text-muted-foreground"><ManagedText field="passport_passportexperi_26" /></p><h2 className="type-section-title mt-5"><ManagedText field="passport_passportexperi_27" /></h2><p className="mt-6 max-w-lg text-muted-foreground">{version === "child" ? "Детский паспорт готовится к выпуску. Скоро покажем его подробнее." : (!containsEditorialProcessCopy(selected.purchaseText) && selected.purchaseText) || formatRussianText("Уточнить возможность приобретения паспорта и актуальные условия можно напрямую у Алёны.")}</p><div className={styles.actions}>{version === "adult" && <Link href={contact} className={primaryAction}>Узнать, как приобрести паспорт <ArrowRight size={15} /></Link>}{version === "adult" && safeContactUrl(selected.purchaseUrl) && <a href={safeContactUrl(selected.purchaseUrl)!} className={secondaryAction}>Связаться</a>}{socials.length>0&&<div className="basis-full"><div role="group" aria-label="Связь и каналы проекта" className="flex flex-wrap items-center gap-2">{socials.map(({brand,href,label})=><SocialIconLink key={brand} brand={brand} href={href} label={label} newTab={brand!=="telegram"}/>)}</div>{socials.some(link=>link.brand==="instagram")&&<p className="mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground">{socialDisclaimer||"* Instagram принадлежит компании Meta, признанной экстремистской организацией и запрещённой в РФ."}</p>}</div>}</div></div><div className="border-t border-border pt-8 md:border-l md:border-t-0 md:pl-12 md:pt-0"><p className="type-eyebrow text-muted-foreground"><ManagedText field="passport_passportexperi_28" /></p><h3 className="type-editorial mt-5"><ManagedText field="passport_passportexperi_29" /></h3><p className="mt-5 max-w-lg text-muted-foreground"><ManagedText field="passport_passportexperi_30" /></p><Link href={passportPartnerFormHref()} className={`mt-7 ${secondaryAction}`}>Предложить участие организации <ArrowRight size={15} /></Link></div></div></section>
    </div>
  );
}
