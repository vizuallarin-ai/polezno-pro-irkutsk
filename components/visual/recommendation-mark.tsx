import { BadgeCheck } from "lucide-react";

export function RecommendationMark() {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-baikal/30 bg-background px-2 py-1 text-xs font-medium text-baikal">
      <BadgeCheck size={16} aria-hidden="true" className="shrink-0" />
      Рекомендуем
    </span>
  );
}