import type { ExperienceItem } from "@/lib/data/experiences";

export type DiscoverDuration = { label: string; value: string };

/** Abbreviate only unambiguous minute/hour expressions; don't guess at alternatives,
 * ranges or other editorial conditions supplied by the catalog. */
function compactDuration(value: string): string {
  const match = /^(?:(\d+)\s*час(?:а|ов)?\s*)?(?:(\d+)\s*минут(?:а|ы)?)?$/iu.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return value.trim();
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  return [hours > 0 && `${hours} ч`, minutes > 0 && `${minutes} мин`].filter(Boolean).join(" ") || value.trim();
}

export function discoverDurations(experience: Pick<ExperienceItem, "durationLabel" | "duration">): DiscoverDuration[] {
  const label = experience.durationLabel?.trim();
  if (label) {
    // Split only explicit, named parts. For any other descriptions preserve the source text.
    const combined = /^экскурсия\s+(.+?)\s*\+\s*мастер[-‐‑]класс\s+(.+)$/iu.exec(label);
    if (combined) return [
      { label: "Экскурсия", value: compactDuration(combined[1]) },
      { label: "Мастер-класс", value: compactDuration(combined[2]) },
    ];
    return [{ label: "Продолжительность", value: compactDuration(label) }];
  }
  if (typeof experience.duration !== "number" || !Number.isSafeInteger(experience.duration) || experience.duration <= 0) return [];
  const hours = Math.floor(experience.duration / 60);
  const minutes = experience.duration % 60;
  return [{ label: "Продолжительность", value: [hours > 0 && `${hours} ч`, minutes > 0 && `${minutes} мин`].filter(Boolean).join(" ") }];
}
