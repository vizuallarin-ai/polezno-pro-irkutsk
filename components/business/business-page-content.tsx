import { headingByDefault } from "@/lib/public-headings";
import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";
import type { SiteContacts } from "@/lib/site-settings";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CityImage } from "@/components/visual/city-image";
import { resolveVisualImage } from "@/lib/visual-assets";
import type { Route } from "@/lib/data/routes";
import type { ExploreMaterialView } from "@/lib/explore";
import {
  BUSINESS_AUDIENCES,
  BUSINESS_DIRECTIONS,
  type BusinessDirection,
  BUSINESS_FAQ,
  BUSINESS_FORMATS,
  BUSINESS_TASK_EXAMPLES,
  BUSINESS_WHY_POINTS,
  BUSINESS_WORKFLOW_STEPS,
} from "@/lib/business-constants";
import { BusinessForm } from "@/components/forms/business-form";
import { ROUTE_FORMAT_LABELS } from "@/lib/data/routes";
import { ROUTE_CATEGORY_LABELS } from "@/types/map";
import { cn } from "@/lib/utils";

interface BusinessPageContentProps {
  corporateRoutes: Route[];
  businessArticles: ExploreMaterialView[];
  businessDirections?: BusinessDirection[];
  isPreview?: boolean;
  initialTaskType?: string;
  initialRouteSlug?: string;
  initialExcursionSlug?: string;
  initialSourceBlock?: string;
  initialMessage?: string;
  initialSourceTitle?: string;
  fallbackContact?: SiteContacts;
}

function buildBusinessFormHref(taskType: string, sourceBlock: string) {
  const params = new URLSearchParams({ taskType, sourceBlock });
  return `/business?${params.toString()}#business-form`;
}

export function BusinessPageContent({
  corporateRoutes,
  businessArticles,
  businessDirections = BUSINESS_DIRECTIONS,
  isPreview = false,
  initialTaskType,
  initialRouteSlug,
  initialExcursionSlug,
  initialSourceBlock,
  initialMessage,
  initialSourceTitle,
  fallbackContact,
}: BusinessPageContentProps) {
  return (
    <div className="pt-24 min-h-screen">
      {isPreview && <div className="mx-auto max-w-7xl px-6 lg:px-8"><div className="mt-4 flex justify-between gap-3 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"><span>Предпросмотр черновика направления - посетителям эта версия не видна.</span><Link href="/api/exit-preview" className="underline underline-offset-4">Выйти</Link></div></div>}
      {/* Hero */}
      <section className="section-pad border-b border-border/70">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            <div>
              <p className="type-caption uppercase tracking-[0.22em] text-muted-foreground mb-5">
                B2B-направление «Полезно про Иркутск»
              </p>
              <h1 className="type-display-xl text-foreground mb-6 max-w-[12ch]">
                <ManagedText field="business_hero_title" />
              </h1>
              <p className="type-body-lg text-muted-foreground max-w-lg mb-8">
                <ManagedText field="business_businesspageco_01" />
              </p>
              <ul className="flex flex-col gap-3 mb-10">
                {[
                  "Делегации и корпоративные гости",
                  "Сопровождение турпроектов",
                  "Обучение персонала отелей и ресторанов",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 type-body-sm text-muted-foreground">
                    <span className="mt-2 w-1 h-1 rounded-full bg-baikal shrink-0" aria-hidden />
                    {formatRussianText(item)}
                  </li>
                ))}
              </ul>
              <Link
                href="#business-form"
                className="cta-primary type-button group"
              >
                Обсудить программу
                <ArrowRight
                  size={14}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>
            </div>
            <div className="sh-business-hero-panel" role="img" aria-label="Деловые программы в Иркутске: гости и делегации, сопровождение проектов, обучение команд">
              <p className="sh-business-hero-panel__eyebrow">Иркутск · для команд</p>
              <h2><ManagedText field="business_businesspageco_02" /></h2>
              <div className="sh-business-hero-panel__list" aria-hidden="true">
                <p><b>01</b><i /><span>Гости и делегации</span></p>
                <p><b>02</b><i /><span>Сопровождение проектов</span></p>
                <p><b>03</b><i /><span>Обучение команд</span></p>
              </div>
              <p className="sh-business-hero-panel__note">{formatRussianText("Авторский взгляд на город и его контекст")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Directions */}
      <section className="py-20 lg:py-28" aria-labelledby="directions-heading">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mb-14 lg:mb-20">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
              Направления
            </p>
            <h2
              id="directions-heading"
              className="type-section-title text-foreground max-w-xl"
            >
              <ManagedText field="business_businesspageco_03" />
            </h2>
          </div>

          <div className="sh-business-directions flex flex-col gap-16 lg:gap-24">
            {businessDirections.map((direction, index) => {
              const Icon = direction.icon;
              const isEven = index % 2 === 0;
              return (
                <div
                  key={direction.id}
                  id={`service-${direction.id}`}
                  className={cn(
                    "sh-business-direction scroll-mt-32 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-start",
                    !isEven && "lg:[&>div:first-child]:order-2"
                  )}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-4">
                      <span className="font-serif text-4xl font-light text-muted-foreground">
                        {direction.number}
                      </span>
                      <Icon size={22} className="text-baikal" strokeWidth={1.25} />
                    </div>
                    <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                      {direction.subtitle}
                    </p>
                    <h3 className="type-editorial">
                      {formatRussianText(direction.title)}
                    </h3>
                    <p className="text-muted-foreground leading-relaxed max-w-md">
                      {formatRussianText(direction.description)}
                    </p>
                    <p className="type-body-sm text-muted-foreground">
                      {direction.conditions}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {direction.tags.map((tag) => (
                        <span
                          key={tag}
                          className="sh-business-chip text-xs uppercase text-muted-foreground border border-border px-3 py-1"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <Link
                      href={buildBusinessFormHref(direction.taskType, `direction-${direction.slug}`)}
                      className="sh-context-action inline-flex items-center gap-2 text-sm font-medium text-foreground group w-fit mt-2"
                    >
                      Обсудить это направление
                      <ArrowRight
                        size={14}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </Link>
                  </div>
                  <div className="sh-business-examples flex flex-col gap-3 border border-border bg-card p-6 lg:p-8">
                    <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">
                      Примеры задач
                    </p>
                    <ul className="flex flex-col gap-3">
                    {direction.examples.map((example) => (
                      <li
                        key={example}
                        className="flex items-start gap-3 text-sm text-muted-foreground"
                      >
                        <span className="w-1 h-1 rounded-full bg-baikal mt-2 shrink-0" />
                        {example}
                      </li>
                    ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Audience */}
      <section className="py-16 lg:py-20 bg-card border-y border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
            Для кого
          </p>
          <h2 className="type-section-title mb-10">
            <ManagedText field="business_businesspageco_04" />
          </h2>
          <div className="flex flex-wrap gap-3">
            {BUSINESS_AUDIENCES.map((item) => (
              <span
                key={item}
                className="sh-business-chip text-sm border border-border bg-background px-4 py-2 text-muted-foreground"
              >
                {formatRussianText(item)}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Task examples */}
      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
            Примеры задач
          </p>
          <h2 className="type-section-title mb-10 max-w-lg">
            <ManagedText field="business_businesspageco_05" />
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BUSINESS_TASK_EXAMPLES.map((task) => (
              <li
                key={task}
                className="sh-business-benefit flex items-start gap-3 text-sm text-muted-foreground border border-border p-4"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-baikal mt-1.5 shrink-0" />
                {task}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Workflow */}
      <section className="py-16 lg:py-24 bg-card border-y border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
            Процесс
          </p>
          <h2 className="type-section-title mb-12">
            <ManagedText field="business_businesspageco_06" />
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {BUSINESS_WORKFLOW_STEPS.map((step) => (
              <div key={step.step} className="flex flex-col gap-3">
                <span className="font-serif text-3xl font-light text-muted-foreground">
                  {step.step}
                </span>
                <h3 className="text-lg font-medium"><ManagedText field={headingByDefault("businesscopy", "heading", step.title)} fallback={step.title} /></h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  <ManagedText field={headingByDefault("businesscopy", "subtitle", step.text)} fallback={step.text} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Alyona */}
      <section className="py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
            Экспертиза
          </p>
          <h2 className="type-section-title mb-12 max-w-lg">
            <ManagedText field="business_businesspageco_07" />
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {BUSINESS_WHY_POINTS.map((point) => (
              <div key=<ManagedText field={headingByDefault("businesscopy", "heading", point.title)} fallback={point.title} /> className="flex flex-col gap-2">
                <h3 className="text-lg font-medium"><ManagedText field={headingByDefault("businesscopy", "heading", point.title)} fallback={point.title} /></h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  <ManagedText field={headingByDefault("businesscopy", "subtitle", point.text)} fallback={point.text} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Formats */}
      <section className="py-16 lg:py-20 bg-card border-y border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
            Форматы
          </p>
          <h2 className="type-section-title mb-10">
            <ManagedText field="business_businesspageco_08" />
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {BUSINESS_FORMATS.map((format) => (
              <div
                key=<ManagedText field={headingByDefault("businesscopy", "heading", format.title)} fallback={format.title} />
                className="sh-business-format border border-border bg-background p-6 flex flex-col gap-2"
              >
                <h3 className="font-medium"><ManagedText field={headingByDefault("businesscopy", "heading", format.title)} fallback={format.title} /></h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  <ManagedText field={headingByDefault("businesscopy", "subtitle", format.description)} fallback={format.description} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Corporate routes */}
      {corporateRoutes.length > 0 && (
        <section className="py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
                  Маршруты
                </p>
                <h2 className="type-section-title">
                  <ManagedText field="business_businesspageco_09" />
                </h2>
              </div>
              <Link
                href="/map?filter=corporate"
                className="sh-context-action inline-flex items-center gap-2 text-sm font-medium text-foreground group"
              >
                Все маршруты
                <ArrowRight
                  size={14}
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-6">
              {corporateRoutes.map((route) => (
                <CorporateRouteCard key={route.slug} route={route} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Lead form */}
      <section
        id="business-form"
        className="py-16 lg:py-24 bg-card border-y border-border scroll-mt-28"
      >
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">
            <div className="lg:sticky lg:top-32 lg:self-start">
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
                Заявка
              </p>
              <h2 className="type-section-title mb-6">
                <ManagedText field="business_businesspageco_10" />
              </h2>
              <p className="text-muted-foreground leading-relaxed max-w-sm mb-8">
                <ManagedText field="business_businesspageco_11" />
              </p>
              {initialTaskType !== "partner_program" && (
                <p className="mb-4">
                  <Link
                    href={buildBusinessFormHref("partner_program", "business-partnership")}
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-baikal underline underline-offset-4"
                  >
                    Предложить участие в Паспорте путешественника
                  </Link>
                </p>
              )}
              <Link
                href="/contact"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors underline-offset-4 hover:underline"
              >
                Или напишите через контакты
              </Link>
            </div>
            <BusinessForm
              id="business-inquiry"
              key={JSON.stringify([initialTaskType, initialSourceBlock, initialRouteSlug, initialExcursionSlug])}
              initialTaskType={initialTaskType}
              initialRouteSlug={initialRouteSlug}
              initialExcursionSlug={initialExcursionSlug}
              initialSourceBlock={initialSourceBlock}
              initialMessage={initialMessage}
              initialSourceTitle={initialSourceTitle}
              fallbackContact={fallbackContact}
            />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-3xl px-6 lg:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
            FAQ
          </p>
          <h2 className="type-section-title mb-10">
            <ManagedText field="business_businesspageco_12" />
          </h2>
          <div className="flex flex-col divide-y divide-border border-y border-border">
            {BUSINESS_FAQ.map((item) => (
              <details key=<ManagedText field={headingByDefault("businesscopy", "heading", item.question)} fallback={item.question} /> className="group py-5">
                <summary className="cursor-pointer text-sm font-medium list-none flex items-center justify-between gap-4">
                  <ManagedText field={headingByDefault("businesscopy", "heading", item.question)} fallback={item.question} />
                  <span className="text-muted-foreground group-open:rotate-45 transition-transform text-lg leading-none">
                    +
                  </span>
                </summary>
                <p className="text-sm text-muted-foreground leading-relaxed mt-3 pr-8">
                  <ManagedText field={headingByDefault("businesscopy", "subtitle", item.answer)} fallback={item.answer} />
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Related articles */}
      {businessArticles.length > 0 && (
        <section className="py-16 lg:py-20 bg-card border-t border-border">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
              Материалы
            </p>
            <h2 className="type-section-title mb-10">
              <ManagedText field="business_businesspageco_13" />
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {businessArticles.map((article) => (
                <Link
                  key={article.slug}
                  href={`/explore/${article.slug}`}
                  className="sh-business-editorial-card group flex flex-col border border-border bg-background hover:border-foreground/20 transition-colors"
                >
                  <CityImage
                    src={article.coverUrl}
                    alt={article.title}
                    aspectRatio="16/10"
                    sizes="(max-width: 768px) 100vw, 33vw"
                    imageClassName="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div className="p-5 flex flex-col gap-2 flex-1">
                    <h3 className="type-editorial text-xl leading-snug group-hover:text-baikal transition-colors">
                      {article.title}
                    </h3>
                    {article.subtitle && <p className="e5-story-deck">{article.subtitle}</p>}
                    <p className="text-sm text-muted-foreground line-clamp-2 flex-1">
                      {article.excerpt}
                    </p>
                    <span className="inline-flex items-center gap-2 text-sm font-medium mt-2">
                      Читать
                      <ArrowRight
                        size={13}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            <Link
              href="/explore/business"
              className="inline-flex items-center gap-2 text-sm font-medium text-foreground mt-8 group"
            >
              Все материалы для бизнеса
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>
        </section>
      )}

      {/* Final CTA */}
      <section className="py-20 lg:py-28 bg-baikal text-white">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 text-center">
          <h2 className="type-section-title mb-6 text-white">
            <ManagedText field="business_businesspageco_14" />
          </h2>
          <p className="text-white/70 max-w-md mx-auto mb-10">
            <ManagedText field="business_businesspageco_15" />
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="#business-form"
              className="cta-on-dark-primary type-button"
            >
              Оставить заявку
            </Link>
            <Link
              href="/map"
              className="cta-on-dark-secondary type-button"
            >
              Смотреть маршруты
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function CorporateRouteCard({ route }: { route: Route }) {
  const params = new URLSearchParams({
    route: route.slug,
    taskType: "route_program",
    sourceBlock: "routes",
    sourceTitle: route.title,
  });

  const visual = resolveVisualImage({
    coverUrl: route.coverImage,
    fallback: "route",
    alt: route.title,
  });

  return (
    <article className="flex flex-col border border-border bg-background hover:border-foreground/30 transition-colors city-card overflow-hidden">
      <CityImage
        src={visual.src}
        alt={visual.alt}
        aspectRatio="16/10"
        sizes="(max-width: 1200px) 50vw, 25vw"
      />
      <div className="flex flex-col flex-1 p-5 gap-3">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {ROUTE_CATEGORY_LABELS[route.mapCategory]} ·{" "}
          {ROUTE_FORMAT_LABELS[route.format]}
        </p>
        <h3 className="text-lg font-medium leading-snug">{route.title}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 flex-1">
          {route.description}
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <Link
            href={`/map/${route.slug}`}
            className="inline-flex h-10 items-center justify-center gap-2 bg-foreground text-primary-foreground px-4 text-sm font-medium hover:bg-foreground/90 transition-colors"
          >
            Открыть маршрут
            <ArrowRight size={13} />
          </Link>
          <Link
            href={`/business?${params.toString()}#business-form`}
            className="inline-flex min-h-10 items-center justify-center border border-border px-3 py-2 text-sm font-medium text-balance hover:bg-muted transition-colors"
          >
            Запросить корпоративный формат
          </Link>
        </div>
      </div>
    </article>
  );
}
