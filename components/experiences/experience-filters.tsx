"use client";

import { useRef, useState } from "react";
import {
  EXPERIENCE_FILTERS,
  type ExperienceFilterId,
} from "@/lib/data/experiences";
import { cn } from "@/lib/utils";
import { additionalExperienceSelections, PRIMARY_EXPERIENCE_FILTERS } from "@/lib/route-catalog-presentation";

const groups: { label: string; ids: ExperienceFilterId[] }[] = [
  { label: "Формат", ids: ["corporate", "walking"] },
  { label: "Время", ids: ["1-2h", "half-day"] },
  { label: "Оплата", ids: ["free", "paid"] },
  { label: "Подборки", ids: ["first-visit", "architecture", "history", "gastro", "baikal-nearby", "locals"] },
];

interface ExperienceFiltersProps {
  activeFilter: ExperienceFilterId;
  onFilterChange: (id: ExperienceFilterId) => void;
  time: string;
  onTimeChange: (value: string) => void;
  hasUncertainDuration: boolean;
}

export function ExperienceFilters({ activeFilter, onFilterChange, time, onTimeChange, hasUncertainDuration }: ExperienceFiltersProps) {
  const [expanded, setExpanded] = useState(false);
  const disclosureRef = useRef<HTMLButtonElement>(null);
  const selections = additionalExperienceSelections(activeFilter, time);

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
        {PRIMARY_EXPERIENCE_FILTERS.map(filterButton)}
        <button
          type="button"
          ref={disclosureRef}
          aria-expanded={expanded}
          aria-controls="route-additional-filters"
          onClick={() => setExpanded(!expanded)}
          className="min-h-11 rounded-[var(--sh-radius-control-a)] border border-border px-3 text-sm text-baikal focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {expanded ? "Скрыть фильтры" : "Ещё фильтры"}{selections.count > 0 ? ` (${selections.count})` : ""}
        </button>
      </div>
      {selections.count > 0 && !expanded && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-foreground" role="group" aria-label="Активные дополнительные фильтры">
          {selections.formatLabel && (
            <button type="button" className="min-h-11 rounded-[var(--sh-radius-control-a)] border border-border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => { disclosureRef.current?.focus(); onFilterChange("all"); }}>
              {selections.formatLabel}<span aria-hidden="true"> ×</span><span className="sr-only">: сбросить фильтр</span>
            </button>
          )}
          {selections.timeLabel && (
            <button type="button" className="min-h-11 rounded-[var(--sh-radius-control-a)] border border-border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => { disclosureRef.current?.focus(); onTimeChange(""); }}>
              {selections.timeLabel}<span aria-hidden="true"> ×</span><span className="sr-only">: сбросить длительность</span>
            </button>
          )}
        </div>
      )}
      {selections.timeLabel && hasUncertainDuration && <p className="mt-2 text-sm text-muted-foreground">Программы с переменной длительностью можно найти без фильтра по времени.</p>}
      <div id="route-additional-filters" hidden={!expanded}>
        <div className="e5-filter-top mt-3">
          <label><span className="mb-1 block text-sm text-muted-foreground">Длительность прогулки</span><select value={time} onChange={event => onTimeChange(event.target.value)}><option value="">Любая длительность</option><option value="short">До 2 часов</option><option value="long">Более 2 часов</option></select></label>
        </div>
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
