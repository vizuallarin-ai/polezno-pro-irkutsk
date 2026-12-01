"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  filterExperiences,
  isExperienceFilterId,
  type ExperienceFilterId,
  type ExperienceItem,
} from "@/lib/data/experiences";
import { ExperienceFilters } from "@/components/experiences/experience-filters";
import { ExperienceCard } from "@/components/experiences/experience-card";
import { RouteIndexCtaBlock } from "@/components/routes/route-cta-block";
import { trackAnalyticsEvent } from "@/lib/analytics-events";

interface RoutesPageClientProps {
  experiences: ExperienceItem[];
  isDraftPreview?: boolean;
}

export function RoutesPageClient({
  experiences,
  isDraftPreview = false,
}: RoutesPageClientProps) {
  const searchParams = useSearchParams();
  const filterParam = searchParams.get("filter");
  const [userFilter, setUserFilter] = useState<ExperienceFilterId>("all");
  const activeFilter: ExperienceFilterId =
    filterParam && isExperienceFilterId(filterParam) ? filterParam : userFilter;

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
        <section className="border-b border-border bg-background pt-24 lg:pt-28">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-10 lg:py-14">
            <h1 className="type-page-title text-foreground mb-3">
              Маршруты по Иркутску
            </h1>
            <p className="type-lead text-muted-foreground max-w-2xl">
              Авторские прогулки и экскурсии с Алёной. Каталог пополняется
              после редакционной подготовки материалов.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 lg:px-8 py-8 lg:py-12">
          <div className="max-w-3xl border-y border-border py-10 lg:py-14">
            <p className="type-eyebrow text-muted-foreground mb-3">Каталог</p>
            <h2 className="type-section-title text-foreground mb-4">
              Экскурсии готовятся к публикации
            </h2>
            <p className="type-body text-muted-foreground">
              Мы сверяем описания и условия с автором. Пока можно написать
              Алёне и обсудить прогулку по Иркутску.
            </p>
          </div>
        </section>

        <RouteIndexCtaBlock />
      </>
    );
  }

  return (
    <>
      <section className="border-b border-border bg-background pt-24 lg:pt-28">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-10 lg:py-14">
          {isDraftPreview && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"><span>Предпросмотр чернового каталога. Коммерческие условия ожидают подтверждения владельца.</span><Link href="/api/exit-preview" className="underline underline-offset-4">Выйти</Link></div>}
          <h1 className="type-page-title text-foreground mb-3">
            Маршруты по Иркутску
          </h1>
          <p className="type-lead text-muted-foreground max-w-2xl">
            Авторские прогулки и экскурсии с Алёной: выберите формат, узнайте
            условия и оставьте заявку на удобную дату.
          </p>
          <div className="mt-6">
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

      <section className="mx-auto max-w-7xl px-6 lg:px-8 py-8 lg:py-12">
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
                    experience={experience}
                  />
                ))}
              </div>
            )}
          </div>

        </div>
      </section>

      {guidedExcursions.length > 0 && (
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
