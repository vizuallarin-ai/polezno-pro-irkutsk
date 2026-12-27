import { EXPERIENCE_FILTERS, type ExperienceFilterId } from "./data/experiences";

export const PRIMARY_EXPERIENCE_FILTERS: readonly ExperienceFilterId[] = ["all", "guided", "self-guided"];

export function routeCatalogContext(filter: ExperienceFilterId): { title: string; intro: string; eyebrow?: string } | null {
  if (filter === "guided") return {
    title: "Экскурсии с гидом",
    intro: "Выберите экскурсию с гидом или маршрут, который можно пройти с сопровождением.",
  };
  if (filter === "self-guided") return {
    title: "Готовые маршруты",
    eyebrow: "Самостоятельные прогулки",
    intro: "Выберите самостоятельный маршрут и открывайте Иркутск в своём темпе.",
  };
  // Other content filters keep the editorial, CMS-managed general heading.
  return null;
}

export function additionalExperienceSelections(filter: ExperienceFilterId, time: string) {
  const formatLabel = PRIMARY_EXPERIENCE_FILTERS.includes(filter)
    ? null
    : EXPERIENCE_FILTERS.find((option) => option.id === filter)?.label ?? null;
  const timeLabel = time === "short" ? "До 2 часов" : time === "long" ? "Более 2 часов" : null;
  return { formatLabel, timeLabel, count: Number(!!formatLabel) + Number(!!timeLabel) };
}

// With the unfiltered catalog, the primary guided action opens precisely the same
// catalog that the marketing block links to. Retain the distinct escape route
// from self-guided/thematic/search/duration-filtered lists.
export function shouldShowGuidedCrossLink(filter: ExperienceFilterId, query: string, time: string, hasExcursions: boolean) {
  return hasExcursions && filter !== "guided" && (filter !== "all" || !!query || !!time);
}
