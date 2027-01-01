"use client";
import { ManagedText, useManagedText } from "@/components/cms/managed-text";
import { PhotoCredit } from "@/components/visual/photo-credit";

import { PassportGallery } from "./passport-gallery";
import { passportAssetAspectRatio, passportProductGallery, type GalleryAsset } from "@/lib/passport-gallery";
import { PassportMediaSection } from "./passport-media";
import { compactPassportPlaces } from "@/lib/passport-edition-places";
import styles from "./passport-actions.module.css";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SocialIconLink } from "@/components/contact/social-icon-link";
import type { SocialContactLink } from "@/lib/social-contact";
import { PassportPartnershipEntry } from "./passport-partnership-entry";
import { passportPartnerFormHref } from "@/lib/business-form-href";
import Image from "next/image";
import { Search } from "lucide-react";
import { formatPublicTextFields, formatRussianText } from "@/lib/typography/russian";

import { trackAnalyticsEvent } from "@/lib/analytics-events";
import { PassportPartnerCard } from "./passport-partner-card";
import { recoverInitialPartnerHash } from "./partner-hash-recovery";
import { PARTNER_PREVIEW_SIZE, passportDirectoryHref, partnerDetailHref } from "@/lib/passport-partner-presentation";
import { usePassportHeaderEdge } from "./passport-header-edge";
import { withoutPassportEyebrowNumber } from "@/lib/passport-header-layout";
import { partnerCatalogFilter } from "@/lib/partner-public-projection";
type Story = { id: string; title: string; subtitle?: string; slug: string; excerpt: string; placeIds: string[]; image: string; imageAlt: string; published: boolean };
type Place = { publicHref?: string; id: string; title: string; slug: string; address: string; image: string; imageAlt: string };
type Route = { title: string; slug: string; description: string; image: string; published: boolean };
type PassportPage = { gallery?: GalleryAsset[]; title: string; summary: string; description: string; rules: string; hero: string; heroAlt: string; heroAuthor: string; heroSourceUrl: string; heroLicenseText: string; purchaseText: string; purchaseUrl: string; routes: Route[]; places: Place[]; articles: Story[] };
export type PassportCategory = { id: string; name: string };
export type PassportPartner = { stampImage?: string; stampLocation?: string; openingHours?: string; latitude?: number; longitude?: number; id: string; name: string; status: string; categoryId: string; categoryName: string; description: string; address: string; adult: boolean; child: boolean; stampConditions: string; benefits: string; benefitConditions: string; url: string; logo: string; demo?: boolean; routeHref?: string; routeTitle?: string };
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
  const sectionNavRef=useRef<HTMLDivElement>(null);
  usePassportHeaderEdge(sectionNavRef);
  const aboutEyebrow=withoutPassportEyebrowNumber(useManagedText("passport_passportexperi_02"),"01");
  const versionsEyebrow=withoutPassportEyebrowNumber(useManagedText("passport_passportexperi_05"),"02");
  const buyEyebrow=withoutPassportEyebrowNumber(useManagedText("passport_passportexperi_26"),"06");
  const [version, setVersion] = useState<Version>(initialVersion);
  const [catalogVersion, setCatalogVersion] = useState<"all" | Version>("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [demonstration, setDemonstration] = useState(false);
  const formattedData = useMemo(() => formatPublicTextFields(data), [data]);
  const selected = formattedData[version];
  const editionPlaces = compactPassportPlaces(selected.places, version, preview);
  const categories = useMemo(() => demonstration ? formattedData.demoCategories || [] : formattedData.categories, [demonstration, formattedData.demoCategories, formattedData.categories]);
  const partners = useMemo(() => demonstration ? formattedData.demoPartners || [] : formattedData.partners, [demonstration, formattedData.demoPartners, formattedData.partners]);
  const filtered = useMemo(() => partners.filter(partner => partnerCatalogFilter(partner, catalogVersion, category, query)), [partners, catalogVersion, category, query]);
  useLayoutEffect(() => {
    if(preview)return;
    function redirectHiddenStamp(){
      const id=/^#stamp-([1-9]\d{0,15})$/.exec(window.location.hash)?.[1];
      if(!id)return false;
      if(!partners.some(p=>p.id===id&&p.status==="published"&&!p.demo)||document.getElementById(`stamp-${id}`))return false;
      const href=partnerDetailHref(id);
      if(href){window.location.replace(href);return true;}
      return false;
    }
    if(redirectHiddenStamp())return;
    const dispose=recoverInitialPartnerHash(window);
    window.addEventListener("hashchange",redirectHiddenStamp);
    return ()=>{dispose?.();window.removeEventListener("hashchange",redirectHiddenStamp);};
  },[preview,partners]);
  const visiblePartners=preview?filtered:filtered.slice(0,PARTNER_PREVIEW_SIZE);
  const reset = () => { setCatalogVersion("all"); setCategory("all"); setQuery(""); };
  const setDemo = (value: boolean) => { setDemonstration(value); reset(); };
  const chooseVersion = (next: Version) => {
    if (next !== version) trackAnalyticsEvent("passport_version", { filter: next });
    setVersion(next);
    setCatalogVersion("all");
    setCategory("all");
    setQuery("");
    if (!preview) {
      const current = new URL(window.location.href);
      current.searchParams.set("version", next);
      window.history.replaceState(null, "", current.pathname + current.search + current.hash);
    }
  };
  const choosePartners = () => { setCatalogVersion("all"); setCategory("all"); setQuery(""); };
  const {hero:productHero,gallery:adultGallery} = passportProductGallery(formattedData.adult.gallery);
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
          <p className="type-lead mt-7 max-w-xl text-muted-foreground">{containsEditorialProcessCopy(formattedData.project.summary) ? "Физический Паспорт дополняет прогулки по Иркутску. На сайте собраны городские места и истории для самостоятельного знакомства." : formattedData.project.summary || "Физический Паспорт и городской путеводитель для тех, кто хочет открыть Иркутск внимательнее."}</p>
          <div className="passport-hero-actions mt-9 flex flex-wrap gap-x-4 gap-y-4"><a href="#buy" className="sh-button sh-button--primary">Где купить Паспорт</a><a href="#partners" className="sh-button sh-button--secondary">Где поставить печать</a><Link href="/map?filter=self-guided" className="sh-button sh-button--secondary">Выбрать маршрут</Link></div>
          <PassportPartnershipEntry />
        </div>
        {productHero ? <div data-passport-product-hero={productHero ? "" : undefined} style={{aspectRatio:passportAssetAspectRatio(productHero)}} className="passport-hero-image relative overflow-hidden bg-muted aspect-video">
          <PassportGallery items={[productHero]} naturalProductFrames heroOnly/>
        </div> : <div className={styles.fallbackHeroFrame} data-passport-fallback-frame>
          <div className="passport-hero-image relative overflow-hidden bg-muted aspect-[4/3] sm:aspect-[5/4] lg:aspect-[5/4]">
            {hero ? <Image src={hero} alt={formattedData.project.hero ? formattedData.project.heroAlt || "Городская фотография Иркутска" : formattedData.heroAlt || "Городская фотография Иркутска"} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover"/> : null}
            {hero && <PhotoCredit className="photo-credit-overlay" author={formattedData.project.hero ? formattedData.project.heroAuthor : formattedData.heroAuthor}
            sourceUrl={formattedData.project.hero ? formattedData.project.heroSourceUrl : formattedData.heroSourceUrl} license={formattedData.project.hero ? formattedData.project.heroLicenseText : formattedData.heroLicenseText}
            modification={(formattedData.project.hero ? formattedData.project.heroLicenseText : formattedData.heroLicenseText) ? "Изображение кадрировано для отображения на сайте." : undefined} />}
          </div>
          <span data-passport-fallback-badge className={`${styles.fallbackHeroBadge} bg-background/90 px-3 py-2 text-xs`}>Иркутск · авторский взгляд</span>
        </div>}
      </section>
      <div ref={sectionNavRef} className={`passport-section-nav border-y border-border ${styles.sectionNav}`}><nav aria-label="Разделы Паспорта" className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-6 py-1 text-sm lg:px-8"><a className="whitespace-nowrap" href="#about">О проекте</a><a className="whitespace-nowrap" href="#inside">Что внутри</a><a className="whitespace-nowrap" href="#versions">Выбрать Паспорт</a><a className="whitespace-nowrap" href="#partners">Печати</a><a className="whitespace-nowrap" href="#route">Маршрут</a><a className="whitespace-nowrap" href="#how">Как это работает</a><a className="whitespace-nowrap" href="#buy">Где купить</a></nav></div>
      <section id="about" className="passport-about mx-auto grid max-w-7xl gap-3 px-6 py-14 lg:px-8 lg:py-20"><p className="type-eyebrow text-muted-foreground"><span className="managed-public-copy" data-content-key="passport_passportexperi_02">{aboutEyebrow}</span></p><div><h2 className="type-section-title max-w-2xl"><ManagedText field="passport_passportexperi_03" /></h2><p className="type-lead mt-5 max-w-3xl text-muted-foreground"><ManagedText field="passport_passportexperi_04" /></p><p className="type-body mt-4 max-w-3xl whitespace-pre-line text-muted-foreground">{containsEditorialProcessCopy(formattedData.project.description) ? formatRussianText("Сайт дополняет физический Паспорт городскими местами и историями, помогая планировать самостоятельное знакомство с Иркутском.") : formattedData.project.description || "Сайт дополняет физический Паспорт, но не заменяет его."}</p></div></section>
      <section id="inside" className="border-y border-border bg-card/50"><div className="mx-auto grid max-w-7xl gap-3 px-6 py-12 lg:px-8"><p className="type-eyebrow text-baikal">Что внутри</p><div><h2 className="type-section-title">Не просто сувенир, а память о прогулках</h2><p className="mt-4 max-w-3xl text-muted-foreground">Авторский Паспорт объединяет знакомство с городом, карту, чек-лист впечатлений, страницы для печатей и заметок. На сайте можно заранее выбрать прогулку и уточнить правила. Физический Паспорт остаётся самостоятельным изданием.</p><p className="mt-4 max-w-3xl text-muted-foreground">Для Иркутска это возможность внимательнее увидеть привычные улицы, познакомить гостей с местной историей и сохранить личные открытия.</p></div></div></section>
      <section id="how" className="mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20"><p className="type-eyebrow text-baikal">Как это работает</p><h2 className="type-section-title mt-3 max-w-3xl">Город становится личной коллекцией открытий</h2><p className="type-lead mt-5 max-w-3xl text-muted-foreground">Физический Паспорт помогает замечать детали, планировать прогулки и хранить впечатления. Печати - часть опыта, а не обязательное условие знакомства с городом.</p><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[["Познакомиться с Паспортом","Посмотрите, что внутри и уточните действующие условия получения."],["Выбрать прогулку","Найдите маршрут и интересные места на карте города."],["Посетить место","Познакомьтесь с его историей и обратите внимание на детали."],["Уточнить правила","Проверьте актуальные условия у выбранной точки."],["Получить печать","При соблюдении правил точки отметьте визит в физическом Паспорте."],["Продолжить открывать город","Храните впечатления и выбирайте следующие прогулки."]].map(([title,description])=><article key={title} className="rounded-xl border border-border bg-card p-5"><h3 className="text-lg font-medium">{title}</h3><p className="mt-2 text-sm text-muted-foreground">{description}</p></article>)}</div></section>

      <section id="versions" className="passport-versions bg-card"><div className="mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-20"><div className="grid gap-3"><p className="type-eyebrow text-muted-foreground"><span className="managed-public-copy" data-content-key="passport_passportexperi_05">{versionsEyebrow}</span></p><div><h2 className="type-section-title"><ManagedText field="passport_passportexperi_06" /></h2><p className="mt-4 max-w-2xl text-muted-foreground"><ManagedText field="passport_passportexperi_07" /></p></div></div>
        <div role="group" aria-label="Версия Паспорта" className="passport-version-tabs mt-6 grid grid-cols-2"><button type="button" aria-pressed={version === "adult"} onClick={() => chooseVersion("adult")} className={`min-h-11 px-4 py-3 text-left text-sm sm:text-base ${version === "adult" ? "text-baikal" : "text-muted-foreground"}`}>Взрослый Паспорт</button><button type="button" aria-pressed={version === "child"} onClick={() => chooseVersion("child")} className={`min-h-11 px-4 py-3 text-left text-sm sm:text-base ${version === "child" ? "text-baikal" : "text-muted-foreground"}`}>Детский Паспорт</button></div>
        {version==="child"?<div className="grid min-h-[8rem] items-center rounded-xl border border-border bg-muted/25 p-5 text-left"><div><p className="type-eyebrow text-baikal">Скоро</p><h3 className="type-section-title mt-3">Детский Паспорт готовится к выпуску.</h3><p className="mt-4 text-muted-foreground">Скоро покажем его подробнее.</p></div></div>:<div className="passport-version-story grid gap-6 py-6 md:grid-cols-[1fr_1fr] md:gap-10"><div><p className="type-eyebrow text-baikal">{version === "adult" ? <ManagedText field="passport_passportexperi_08" /> : <ManagedText field="passport_passportexperi_09" />}</p><h3 className="type-section-title mt-3">{selected.title || (version === "adult" ? "Взрослый Паспорт" : "Детский Паспорт")}</h3>{(!selected.summary || containsEditorialProcessCopy(selected.summary)) && (!selected.description || containsEditorialProcessCopy(selected.description)) && <p className="type-body mt-4 max-w-xl text-muted-foreground">{formatRussianText("Выберите места на маршруте и знакомьтесь с их историей в удобном темпе.")}</p>}{selected.summary && !containsEditorialProcessCopy(selected.summary) && <p className="type-body mt-4 max-w-xl whitespace-pre-line text-muted-foreground">{selected.summary}</p>}{selected.description && !containsEditorialProcessCopy(selected.description) && <p className="type-body mt-3 max-w-xl whitespace-pre-line text-muted-foreground">{selected.description}</p>}</div><div className="passport-edition-details">{(!productHero||adultGallery.length>0)&&<PassportGallery items={adultGallery} naturalProductFrames={Boolean(productHero)}/>}<p className="mt-4 type-body text-muted-foreground">В Паспорте - страницы для впечатлений и печатей. Виды печатей: посвящённые городским достопримечательностям и связанные с учреждениями или брендами. Наличие и условия уточняйте у конкретной точки.</p><h4 className="font-medium"><ManagedText field="passport_passportexperi_10" /></h4><p className="mt-3 whitespace-pre-line text-muted-foreground">{containsEditorialProcessCopy(selected.rules) ? "Как получить Паспорт и где поставить отметки, уточните у Алёны." : selected.rules || "Как получить Паспорт и где поставить отметки, уточните у Алёны."}</p><div className={styles.guideActions}><a href="#buy" className={primaryAction}>Как получить Паспорт</a><a href="#route" className={secondaryAction}>{formatRussianText("Посмотреть места и прогулку")}</a><a href="#partners" onClick={choosePartners} className={secondaryAction}>{partners.length ? "Подходящие партнёры" : "Где получить отметку"}</a></div></div></div>}
      </div></section>
      <section id="partners" data-partner-catalog-section={preview ? undefined : true} className={[styles.partnerCatalogSection, "bg-brand-deep text-white"].join(" ")}><div className="mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-16"><div className="grid gap-3"><p className="type-eyebrow text-white"><ManagedText field="passport_passportexperi_11" /></p><div><h2 className="type-section-title"><ManagedText field="passport_passportexperi_12" /></h2><p className="mt-6 max-w-2xl leading-relaxed text-white/75">{partners.length ? "Партнёры проекта, их печати и условия получения. Перед посещением уточните время работы и действующие условия." : <ManagedText field="passport_passportexperi_14" />}</p></div></div>
        {preview && (formattedData.demoPartners?.length || formattedData.demoCategories?.length) ? <><div className="mt-12 flex flex-wrap items-center gap-4 border-y border-white/25 py-4 text-sm"><span>Состояние просмотра:</span><button type="button" onClick={() => setDemo(false)} aria-pressed={!demonstration} className={`min-h-11 border-b ${!demonstration ? "border-white" : "border-transparent text-white/65"}`}>Реальный реестр</button><button type="button" onClick={() => setDemo(true)} aria-pressed={demonstration} className={`min-h-11 border-b ${demonstration ? "border-white" : "border-transparent text-white/65"}`}>Демонстрация</button></div>{demonstration && <p className="mt-5 text-sm text-white">Тестовые организации: не являются партнёрами проекта.</p>}</> : null}
        {(partners.length > 0 || preview) && <><div className="mt-8 grid gap-4 md:grid-cols-3"><label className="block text-sm">Версия Паспорта<select value={catalogVersion} onChange={(e) => setCatalogVersion(e.target.value as "all" | Version)} className="mt-2 min-h-12 w-full border border-white/60 bg-brand-deep px-3 text-white"><option value="all">Все версии</option><option value="adult">Взрослый</option><option value="child">Детский</option></select></label><label className="block text-sm">Категория<select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-2 min-h-12 w-full border border-white/60 bg-brand-deep px-3 text-white"><option value="all">Все категории</option>{categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label className="block text-sm">Поиск по названию или адресу<span className="relative mt-2 block"><Search size={17} className="absolute left-3 top-4" aria-hidden="true" /><input value={query} onChange={(e) => setQuery(e.target.value)} className="min-h-12 w-full border border-white/40 bg-transparent pl-10 pr-3 text-white placeholder:text-white/85" placeholder="Название или адрес" /></span></label></div><div className={`${styles.partnerFilterActions} mt-5 flex items-center justify-between text-sm`}><span aria-live="polite">{filtered.length ? `Найдено: ${filtered.length}` : ""}</span><button onClick={reset} className={`${onDarkSecondaryAction} max-w-full px-3! py-2! focus-visible:outline-white!`}>Сбросить фильтры</button></div></>}
        {filtered.length ? <div className={styles.partnerGrid}>{visiblePartners.map(partner => <PassportPartnerCard partner={partner} key={partner.id} preview={preview} />)}</div> : <div className="mt-6 border-t border-white/25 py-10"><h3 className="text-lg">{partners.length ? (catalogVersion !== "all" ? "Нет партнёров с подтверждённой версией Паспорта по выбранным фильтрам" : <ManagedText field="passport_passportexperi_15" />) : <ManagedText field="passport_passportexperi_16" />}</h3><p className="mt-3 max-w-xl text-white/70">{partners.length ? (catalogVersion !== "all" ? "Версии Паспорта у некоторых партнёров ещё уточняются. Выберите «Все версии», чтобы увидеть полный каталог." : <ManagedText field="passport_passportexperi_17" />) : <ManagedText field="passport_passportexperi_18" />}</p>{!partners.length && !preview && <div className={styles.actions}><Link href={`/contact?intent=passport&passport=${version}&sourceBlock=passport-stamps#lead-form`} className={onDarkAction}>Уточнить, где поставить печать</Link><Link href={passportPartnerFormHref()} className={onDarkSecondaryAction}>Предложить участие организации</Link></div>}</div>}
        {!preview&&partners.length>0&&<div className="mt-6"><Link className={onDarkSecondaryAction} href={passportDirectoryHref({query,category,version:catalogVersion})}>{query||category!=="all"||catalogVersion!=="all"?`Все результаты (${filtered.length})`:`Все партнёры (${partners.length})`}</Link></div>}
        {partners.length > 0 && <p className={styles.partnerNews}>Новые печати планируется выпускать каждую неделю. О новых партнёрах расскажем в соцсетях и добавим их в каталог.</p>}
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
                  {place.href ? <Link className={`${secondaryAction} self-start`} href={place.href}>{place.title}</Link> : <p className="flex min-h-11 items-start font-medium [overflow-wrap:anywhere]">{place.title}</p>}
                  {place.address && <p className="text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{place.address}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6"><Link href="/map?filter=self-guided" className={primaryAction}>Готовые маршруты</Link></div>
      </section>
      <PassportMediaSection enabled={data.project.mediaCoverageEnabled === true} items={data.project.mediaCoverage || []} />
      <section id="buy" className="bg-card"><div className="mx-auto grid max-w-7xl gap-10 px-6 py-20 md:grid-cols-2 lg:px-8 lg:py-28"><div><p className="type-eyebrow text-muted-foreground"><span className="managed-public-copy" data-content-key="passport_passportexperi_26">{buyEyebrow}</span></p><h2 className="type-section-title mt-5"><ManagedText field="passport_passportexperi_27" /></h2><p className="mt-6 max-w-lg text-muted-foreground">{version === "child" ? "Детский Паспорт готовится к выпуску. Скоро покажем его подробнее." : (!containsEditorialProcessCopy(selected.purchaseText) && selected.purchaseText) || formatRussianText("Уточнить возможность приобретения Паспорта и актуальные условия можно напрямую у Алёны.")}</p><div className={styles.actions}>{version === "adult" && <Link href={contact} className={primaryAction}>Узнать, как приобрести Паспорт</Link>}{version === "adult" && safeContactUrl(selected.purchaseUrl) && <a href={safeContactUrl(selected.purchaseUrl)!} className={secondaryAction}>Связаться</a>}{socials.length>0&&<div className="basis-full"><div role="group" aria-label="Связь и каналы проекта" className="flex flex-wrap items-center gap-2">{socials.map(({brand,href,label})=><SocialIconLink key={brand} brand={brand} href={href} label={label} newTab={brand!=="telegram"}/>)}</div>{socials.some(link=>link.brand==="instagram")&&<p className="mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground">{socialDisclaimer||"* Instagram принадлежит компании Meta, признанной экстремистской организацией и запрещённой в РФ."}</p>}</div>}</div></div><div className="border-t border-border pt-8 md:border-l md:border-t-0 md:pl-12 md:pt-0"><p className="type-eyebrow text-muted-foreground"><ManagedText field="passport_passportexperi_28" /></p><h3 className="type-editorial mt-5"><ManagedText field="passport_passportexperi_29" /></h3><p className="mt-5 max-w-lg text-muted-foreground"><ManagedText field="passport_passportexperi_30" /></p><Link href={passportPartnerFormHref()} className={`mt-7 ${secondaryAction}`}>Предложить участие организации</Link></div></div></section>
    </div>
  );
}
