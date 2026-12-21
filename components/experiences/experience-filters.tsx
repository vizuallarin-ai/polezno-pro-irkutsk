"use client";

import { useState } from "react";
import {
  EXPERIENCE_FILTERS,
  type ExperienceFilterId,
} from "@/lib/data/experiences";
import { cn } from "@/lib/utils";

const primary: ExperienceFilterId[] = ["all", "guided", "self-guided", "1-2h"];
const groups: { label: string; ids: ExperienceFilterId[] }[] = [
  { label: "Формат", ids: ["corporate", "walking"] },
  { label: "Время", ids: ["half-day"] },
  { label: "Оплата", ids: ["free", "paid"] },
  { label: "Подборки", ids: ["first-visit", "architecture", "history", "gastro", "baikal-nearby", "locals"] },
];

interface ExperienceFiltersProps {
  activeFilter: ExperienceFilterId;
  onFilterChange: (id: ExperienceFilterId) => void;
}

export function ExperienceFilters({ activeFilter, onFilterChange }: ExperienceFiltersProps) {
  const [expanded, setExpanded] = useState(false);
  const isAdditional = !primary.includes(activeFilter);

  function filterButton(id: ExperienceFilterId) {
    const label = EXPERIENCE_FILTERS.find((filter) => filter.id === id)?.label;
    const active = activeFilter === id;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={active}
        onClick={() => onFilterChange(id)}
        className={cn(
          "min-h-11 rounded-[var(--sh-radius-control-a)] border px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          active
            ? "border-foreground bg-foreground text-primary-foreground"
            : "border-border text-foreground hover:border-foreground"
        )}
      >
        {id === "all" ? "Все" : id === "1-2h" ? "1-2 ч" : label}
      </button>
    );
  }

  return (
    <div role="group" aria-label="Фильтры маршрутов и экскурсий">
      <div className="flex flex-wrap gap-2">
        {primary.map(filterButton)}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="route-additional-filters"
          onClick={() => setExpanded(!expanded)}
          className="min-h-11 rounded-[var(--sh-radius-control-a)] border border-border px-3 text-sm text-baikal focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {expanded ? "Скрыть фильтры" : "Ещё фильтры"}
        </button>
      </div>
      {isAdditional && !expanded && (
        <p className="mt-2 text-sm text-foreground">
          Выбран фильтр: {EXPERIENCE_FILTERS.find((filter) => filter.id === activeFilter)?.label}
        </p>
      )}
      <div id="route-additional-filters" hidden={!expanded}>
        <div className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-[auto_auto_auto_1fr]">
          {groups.map(({ label, ids }) => (
            <fieldset key={label} className="min-w-0">
              <legend className="mb-2 text-sm text-muted-foreground">{label}</legend>
              <div className="flex flex-wrap gap-2">{ids.map(filterButton)}</div>
            </fieldset>
          ))}
        </div>
      </div>
    </div>
  );
}
