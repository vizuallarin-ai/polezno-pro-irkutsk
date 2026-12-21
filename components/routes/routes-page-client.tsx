"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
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
  function setUserFilter(filter: ExperienceFilterId) {
    const params = new URLSearchParams(window.location.search);
    params.set("filter", filter);
    router.push("/map?" + params, { scroll: false });
  }
  const activeFilter: ExperienceFilterId =
    filterParam && isExperienceFilterId(filterParam) ? filterParam : "all";

  const isCatalogEmpty = experiences.length === 0;

  const filteredExperiences = useMemo(
    () => filterExperiences(experiences, activeFilter),
    [experiences, activeFilter]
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
            <p className="type-eyebrow text-muted-foreground mb-4">Город пешком</p>
            <h1 className="type-page-title text-foreground mb-4">
              Маршруты по Иркутску
            </h1>
            <p className="type-lead text-muted-foreground max-w-2xl">
              Авторские прогулки с Алёной - чтобы увидеть архитектуру, истории и городские детали. Выберите самостоятельный формат или прогулку вместе с автором.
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
      <section className="border-b border-border bg-background pt-24 lg:pt-28">
        <div className="mx-auto max-w-7xl px-6 pb-5 pt-4 lg:px-8 lg:pb-7 lg:pt-10">
          {isDraftPreview && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"><span>Предпросмотр чернового каталога. Коммерческие условия ожидают подтверждения владельца.</span><Link href="/api/exit-preview" className="underline underline-offset-4">Выйти</Link></div>}
          <h1 className="type-page-title text-foreground mb-3">
            Маршруты по Иркутску
          </h1>
          <p className="type-lead text-muted-foreground max-w-2xl">
            Выберите самостоятельный маршрут или экскурсию с Алёной.
          </p>
          <div className="mt-4">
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
                  Ничего не найдено по фильтру
                </p>
                <p className="text-sm text-muted-foreground mb-6 max-w-sm">
                  Попробуйте другой фильтр или посмотрите все маршруты и
                  экскурсии.
                </p>
                <button
                  type="button"
                  onClick={() => setUserFilter("all")}
                  className="text-sm font-medium text-baikal hover:underline min-h-[44px]"
                >
                  Показать все
                </button>
              </div>
            ) : (
              <div className="grid gap-10 sm:grid-cols-2 xl:grid-cols-3">
                {filteredExperiences.map((experience) => (
                  <ExperienceCard
                    key={experience.id}
                    experience={activeFilter === "all" ? experience : { ...experience, href: experience.href + "?filter=" + activeFilter }}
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
              С гидом
            </p>
            <h2 className="type-section-title text-foreground mb-4">
              С Алёной
            </h2>
            <p className="type-lead text-muted-foreground max-w-2xl mb-8">
              Авторские экскурсии по городу, гастро-маршруты и программы для
              групп - без шаблонных «обзорок». Выберите формат или напишите, и
              соберём день под вас.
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
