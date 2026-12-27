"use client";

import { landmarkMapHref } from "@/lib/route-geometry/landmark-scheme";
import { CityImage } from "@/components/visual/city-image";
import { cn } from "@/lib/utils";
import type { RoutePoint } from "@/lib/data/routes";
import { routePointLogistics } from "@/lib/route-passport-stamps";

interface RoutePointsListProps {
  points: RoutePoint[];
  activePointId?: string | null;
  onPointSelect?: (point: RoutePoint) => void;
  className?: string;
}

export function RoutePointsList({
  points,
  activePointId,
  onPointSelect,
  className,
}: RoutePointsListProps) {
  const PointContainer = onPointSelect ? "button" : "div";
  const sorted = [...points].sort((a, b) => a.order - b.order);

  return (
    <ol className={cn("flex flex-col gap-0", className)}>
      {sorted.map((point, index) => {
        const mapHref = landmarkMapHref(point);
        const isActive = activePointId === point.id;
        return (
          <li key={point.id}>
            {index > 0 && <div className="h-px bg-border mx-5 lg:mx-0" />}
            <PointContainer
              {...(onPointSelect ? { type: "button" as const } : {})}
              id={`point-${point.id}`}
              onClick={onPointSelect ? () => onPointSelect(point) : undefined}
              className={cn(
                "w-full scroll-mt-24 text-left flex gap-4 p-5 lg:px-0 transition-colors duration-150",
                isActive ? "bg-muted/80" : "hover:bg-muted/40",
                onPointSelect && "cursor-pointer",
                !onPointSelect && "cursor-default"
              )}
            >
              <span
                className={cn(
                  "shrink-0 w-8 h-8 flex items-center justify-center text-xs font-medium border",
                  isActive
                    ? "bg-foreground text-primary-foreground border-foreground"
                    : "border-border text-muted-foreground"
                )}
              >
                {point.order}
              </span>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-base font-medium text-foreground">
                    {point.title}
                  </h3>
                  {point.time && (
                    <span className="text-xs text-muted-foreground shrink-0">
                      {point.time}
                    </span>
                  )}
                </div>

                <RoutePointBody point={point} />
              </div>
            </PointContainer>
            <RoutePointEditorialNote point={point} className="ml-16 mr-5 lg:ml-12 lg:mr-0 mb-4" />
            {mapHref && <a href={mapHref} target="_blank" rel="noopener noreferrer" aria-label={`Открыть в Яндекс.Картах: ${point.title} (новая вкладка)`} data-route-stop-map className="sh-button sh-button--secondary ml-16 lg:ml-12 mb-4 min-h-[44px] no-underline">Яндекс.Карты <span className="sr-only"> (новая вкладка)</span></a>}
          </li>
        );
      })}
    </ol>
  );
}

/** The same public fields are rendered once, whether in a list or explorer. */
export function RoutePointBody({point}:{point:RoutePoint}) {
  const logistics=routePointLogistics(point);
  return <>
    {point.image && <div className="relative aspect-[16/9] max-w-sm overflow-hidden border border-border rounded-[var(--sh-radius-media)]">
      <CityImage
          src={point.image}
          alt={point.title}
          aspectRatio="16/9"
          sizes="(max-width: 640px) 100vw, 320px"
          place={point.title}
      />
    </div>}

    <p data-route-stop-description data-route-author-body={point.descriptionVerbatim === true ? "" : undefined} className={cn("text-sm text-muted-foreground leading-relaxed break-words", point.descriptionVerbatim === true ? "whitespace-pre-wrap" : "whitespace-pre-line")}>
      {point.description}
    </p>

    {logistics && (
      <p data-route-stop-logistics className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line border-l-2 border-baikal pl-3">
        <span className="text-xs uppercase tracking-widest text-muted-foreground block mb-1">
          Что заметить
        </span>
        {logistics}
      </p>
    )}
  </>;
}

export function RoutePointEditorialNote({point,className}:{point:RoutePoint;className?:string}) {
  return <>
    {point.editorialNote && (
      <aside data-route-editorial-note aria-label="Примечание редакции" className={cn("border-l-2 border-border pl-3 text-sm text-muted-foreground", className)}>
        <p className="font-medium text-foreground/90">Примечание редакции</p>
        <p className="mt-1 whitespace-pre-line break-words">{point.editorialNote}</p>
        {point.editorialNoteSource && (
          <a className="mt-1 inline-flex min-h-[44px] items-center text-baikal underline underline-offset-4" href={point.editorialNoteSource} target="_blank" rel="noopener noreferrer">Источник примечания <span className="sr-only"> (новая вкладка)</span></a>
        )}
      </aside>
    )}
  </>;
}
