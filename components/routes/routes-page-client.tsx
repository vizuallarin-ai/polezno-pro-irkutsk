"use client";
import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";


import { catalogMatch, durationBucket } from "@/lib/catalog-search";
import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  filterExperiences,
  isExperienceFilterId,
  type ExperienceFilterId,
  type ExperienceItem,
} from "@/lib/data/experiences";
import { ExperienceFilters } from "@/components/experiences/experience-filters";
import { ExperienceCard } from "@/components/experiences/experience-card";
import { RouteIndexCtaBlock } from "@/components/routes/route-cta-block";
import { PrelaunchState } from "@/components/prelaunch/prelaunch-state";
import { trackAnalyticsEvent } from "@/lib/analytics-events";

interface RoutesPageClientProps {
  experiences: ExperienceItem[];
  filterParam?: string;
  isDraftPreview?: boolean;
}

export function RoutesPageClient({
  experiences,
  filterParam,
  isDraftPreview = false,
}: RoutesPageClientProps) {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.get("q") || "";
  const time = params.get("time") || "";
  function setOption(key: string, value: string) {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key,value); else next.delete(key);
    window.history.replaceState(null,"",next.size ? "/map?" + next : "/map");
  }
  function setUserFilter(filter: ExperienceFilterId) {
    const params = new URLSearchParams(window.location.search);
    params.set("filter", filter);
    router.push("/map?" + params, { scroll: false });
  }
  const activeFilter: ExperienceFilterId =
    filterParam && isExperienceFilterId(filterParam) ? filterParam : "all";

  const isCatalogEmpty = experiences.length === 0;

  const filteredExperiences = useMemo(
    () => filterExperiences(experiences, activeFilter).filter(item => catalogMatch(item,query,time)),
    [experiences, activeFilter, query, time]
  );

  const guidedExcursions = useMemo(
    () => experiences.filter((e) => e.kind === "excursion"),
    [experiences]
  );

  if (isCatalogEmpty) {
    return (
      <>
        <section className="sh-route-index-hero border-b border-border bg-background pt-24 lg:pt-28">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-12 lg:py-20">
            <p className="type-eyebrow text-muted-foreground mb-4"><ManagedText field="walks_routespageclie_01" /></p>
            <h1 className="type-page-title text-foreground mb-4">
              <ManagedText field="walks_catalog_title" />
            </h1>
            <p className="type-lead text-muted-foreground max-w-2xl">
              <ManagedText field="walks_routespageclie_02" />
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 lg:px-8 py-8 lg:py-12">
          <PrelaunchState surface="map" />
        </section>

        <RouteIndexCtaBlock />
      </>
    );
  }

  return (
    <>
      <section className="e5-catalog-head pt-24 lg:pt-28">
        <div className="mx-auto max-w-7xl px-6 pb-5 pt-4 lg:px-8 lg:pb-7 lg:pt-10">
          {isDraftPreview && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"><span>Предпросмотр чернового каталога. Коммерческие условия ожидают подтверждения владельца.</span><Link href="/api/exit-preview" className="underline underline-offset-4">Выйти</Link></div>}
          <div className="e5-catalog-intro"><div><p className="type-eyebrow"><ManagedText field="walks_routespageclie_03" /></p><h1 className="type-page-title text-foreground">
            <ManagedText field="walks_catalog_title" />
          </h1></div>
          <p className="type-lead text-muted-foreground max-w-2xl">
            <ManagedText field="walks_routespageclie_04" />
          </p></div>
          <div className="e5-filter-panel">
            <div className="e5-filter-top">
              <label><span className="sr-only">Поиск маршрута или экскурсии</span><input type="search" value={query} onChange={event => setOption("q",event.target.value)} placeholder="Найти маршрут или экскурсию" /></label>
              <label><span className="sr-only">Продолжительность прогулки</span><select value={time} onChange={event => setOption("time",event.target.value)}><option value="">Любая продолжительность</option><option value="short">До 2 часов</option><option value="long">Больше 2 часов</option></select></label>
            </div>
            {time && experiences.some(item=>!durationBucket(item)) && <p className="text-sm text-muted-foreground">Программы с переменной длительностью можно найти без фильтра по времени.</p>}
            <ExperienceFilters
              activeFilter={activeFilter}
              onFilterChange={(id) => {
                setUserFilter(id);
                trackAnalyticsEvent("map_interaction", {
                  sourceBlock: "map-filters",
                  filter: id,
                });
              }}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-4 lg:px-8 lg:py-8">
        <p className="mb-3 text-sm text-muted-foreground" aria-live="polite" aria-atomic="true">Найдено: {filteredExperiences.length}</p>
        <div>
          <div>
            {filteredExperiences.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-6 border border-dashed border-border text-center">
                <p className="text-base font-medium text-foreground mb-2">
                  По выбранным условиям ничего не найдено
                </p>
                <p className="text-sm text-muted-foreground mb-6 max-w-sm">
                  Попробуйте другой фильтр или посмотрите все маршруты и
                  экскурсии.
                </p>
                <button
                  type="button"
                  onClick={() => router.push("/map",{scroll:false})}
                  className="text-sm font-medium text-baikal hover:underline min-h-[44px]"
                >
                  Показать все
                </button>
              </div>
            ) : (
              <div className="e5-catalog-grid">
                {filteredExperiences.map((experience) => (
                  <ExperienceCard
                    key={experience.id}
                    experience={{...experience, href: experience.href + (params.size ? "?" + params.toString() : "")}}
                  />
                ))}
              </div>
            )}
          </div>

        </div>
      </section>

      {activeFilter !== "guided" && guidedExcursions.length > 0 && (
        <section className="border-t border-border bg-muted/20">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-12 lg:py-16">
            <p className="type-eyebrow text-muted-foreground mb-3">
              <ManagedText field="walks_routespageclie_05" />
            </p>
            <h2 className="type-section-title text-foreground mb-4">
              <ManagedText field="walks_routespageclie_06" />
            </h2>
            <p className="type-lead text-muted-foreground max-w-2xl mb-8">
              <ManagedText field="walks_routespageclie_07" />
            </p>
            <Link
              href="/map?filter=guided"
              className="inline-flex h-11 min-h-[44px] items-center justify-center gap-2 border border-border bg-background px-6 text-sm font-medium text-foreground hover:bg-muted transition-colors duration-200"
            >
              Смотреть экскурсии с гидом
            </Link>
          </div>
        </section>
      )}

      <RouteIndexCtaBlock />
    </>
  );
}
