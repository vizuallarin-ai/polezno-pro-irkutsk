"use client";
import { ManagedText } from "@/components/cms/managed-text";

import {SaveControl} from "@/components/traveler/save-control";
import { ShareButton } from "@/components/ui/share-button";
import { OfflineRouteDownload } from "@/components/routes/offline-route-download";
import { buildRouteOfflineSheet } from "@/lib/route-offline-sheet";
import { CatalogBackLink } from "@/components/routes/catalog-back-link";
import Link from "next/link";
import {
  Clock,
  MapPin,
  Footprints,
} from "lucide-react";
import type { Route } from "@/lib/data/routes";
import type { ExperienceItem } from "@/lib/data/experiences";
import { routePassportIntro } from "@/lib/route-passport-stamps";
import {
  ROUTE_DIFFICULTY_LABELS,
  ROUTE_FORMAT_LABELS,
} from "@/lib/data/routes";
import {
  formatRouteDistance,
  formatWalkingDuration,
} from "@/lib/route-geometry/format";
import { ROUTE_CATEGORY_LABELS } from "@/types/map";
import { Badge } from "@/components/ui/badge";
import { RouteMap } from "@/components/routes/route-map";
import { R1RouteExplorer } from "@/components/routes/r1-route-explorer";
import { hasRouteAtlasExplorer } from "@/lib/route-geometry/route-atlas-presentation";
import { r1PassagePlacement, SELF_GUIDED_PASSAGE_TITLE, SELF_GUIDED_PASSAGE_TEXT } from "@/lib/route-geometry/r1-passage";
import { RoutePointsList } from "@/components/routes/route-points-list";
import { RouteSalesBlock } from "@/components/routes/route-cta-block";
import { RouteVisualCard } from "@/components/visual/route-visual-card";
import { CityImage } from "@/components/visual/city-image";
import { resolveVisualImage } from "@/lib/visual-assets";

function formatDuration(minutes: number): string {
  if (minutes >= 240) return "Полдня";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h} ч`;
  if (h === 0) return `${m} мин`;
  return `${h} ч ${m} мин`;
}

import type { SouvenirProduct } from "@/lib/souvenirs-types";
import { RelatedSouvenirsBlock } from "@/components/souvenirs/related-souvenirs-block";
import { routeContactHref } from "@/lib/cta-constants";

interface RouteDetailClientProps {
  route: Route;
  similar: Array<Route & Pick<ExperienceItem,"coverAlt"|"coverCredit">>;
  savePublicRoute?: boolean;
  relatedExcursionSlug?: string | null;
  relatedSouvenirs?: SouvenirProduct[];
}

function programHref(
  route: Route,
  format: "self-guided" | "guided" | "corporate"
): string {
  if (format === "corporate") {
    const params = new URLSearchParams({
      route: route.slug,
      format,
      sourceBlock: "route-detail",
      taskType: "route_program",
    });
    return `/business?${params.toString()}#business-form`;
  }
  return routeContactHref(route.slug, "route-detail");
}

function RoutePassageBlock({
  route,
  guidedHref,
  omitSelfGuided=false,
}: {
  route: Route;
  guidedHref: string;
  omitSelfGuided?: boolean;
}) {
  const guidedIsLocal = guidedHref.startsWith("#");
  const variants = [
    {
      key: "self-guided",
      title: SELF_GUIDED_PASSAGE_TITLE,
      text: route.isSelfGuided !== false
        ? SELF_GUIDED_PASSAGE_TEXT
        : "Самостоятельный формат ещё готовится. Пока можно запросить прогулку с Алёной.",
      available: route.isSelfGuided !== false,
      cta: { label: "Список остановок", href: "#route-points", scroll: true },
    },
    {
      key: "guided",
      title: "С Алёной",
      text:
        route.bookingDescription ||
        "Алёна добавит контекст, истории и детали, которые не видны с тротуара.",
      available: route.isGuidedAvailable !== false,
      cta: {
        label: route.bookingCta || "Пройти с Алёной",
        href: guidedHref,
        scroll: guidedIsLocal,
      },
    },
    {
      key: "corporate",
      title: "Корпоратив / программа",
      text: "Соберём день под команду или делегацию: маршрут, еда, логистика - одной связкой.",
      available: Boolean(route.isCorporateAvailable),
      cta: {
        label: "Обсудить программу",
        href: programHref(route, "corporate"),
        scroll: false,
      },
    },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {variants.filter(variant => variant.available && !(omitSelfGuided && variant.key === "self-guided")).map((variant) => (
        <div
          key={variant.key}
          className={`border border-border p-6 bg-card ${
            !variant.available ? "opacity-60" : ""
          }`}
        >
          <h3 className="text-sm font-medium text-foreground mb-2">
            {variant.title}
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
            {variant.text}
          </p>
          {variant.available ? (
            variant.cta.scroll ? (
              <a
                href={variant.cta.href}
                className="sh-button sh-button--secondary min-h-[44px]"
              >
                {variant.cta.label}
              </a>
            ) : (
              <Link
                href={variant.cta.href}
                className="sh-button sh-button--secondary min-h-[44px]"
              >
                {variant.cta.label}
              </Link>
            )
          ) : (
            <p className="text-xs text-muted-foreground">Скоро</p>
          )}
        </div>
      ))}
    </div>
  );
}

export function RouteDetailClient({
  route,
  similar,
  savePublicRoute = false,
  relatedExcursionSlug,
  relatedSouvenirs = [],
}: RouteDetailClientProps) {
  const guideHref = relatedExcursionSlug
    ? `/excursions/${relatedExcursionSlug}`
    : "#lead-form";
  const explorerPilot=hasRouteAtlasExplorer(route);
  const passagePlacement = r1PassagePlacement(route);
  const offlineSheet = buildRouteOfflineSheet(route, savePublicRoute);
  const scrollToPoints = () => {
    document.getElementById("route-points")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <section className="border-b border-border bg-background pt-24 lg:pt-28">
        {route.coverImage && !route.coverImage.endsWith("map-preview.svg") && (() => {
          const heroVisual = resolveVisualImage({
            coverUrl: route.coverImage,
            fallback: "route",
            alt: route.title,
          });
          return (
            <div className="relative mx-auto max-w-7xl px-6 lg:px-8 -mb-4">
              <CityImage
                src={heroVisual.src}
                alt={heroVisual.alt}
                aspectRatio="16/10"
                sizes="(max-width: 1280px) 100vw, 1280px"
                priority
                className="border border-border city-card max-h-[420px]"
                rounded
                overlay
                caption={route.title}
                place={route.tags[0]}
              />
            </div>
          );
        })()}
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-10 lg:py-14">
          <CatalogBackLink />

          <div className="flex flex-wrap gap-2 mb-4">
            <Badge variant={route.type === "free" ? "baikal" : "amber"}>
              {route.type === "free" ? "Бесплатно" : "Платный"}
            </Badge>
            <Badge variant="outline">
              {ROUTE_CATEGORY_LABELS[route.mapCategory]}
            </Badge>
            <Badge variant="outline">{ROUTE_FORMAT_LABELS[route.format]}</Badge>
            {route.isSelfGuided !== false && (
              <Badge variant="outline">Самостоятельно</Badge>
            )}
            {route.isGuidedAvailable !== false && (
              <Badge variant="outline">С гидом</Badge>
            )}
          </div>

          <h1 className="text-3xl lg:text-4xl font-medium text-foreground mb-4 max-w-3xl">
            {route.title}
          </h1>
          {explorerPilot&&<div className="flex flex-wrap gap-3 mb-4">
            <a href="#route-points" className="sh-button sh-button--primary min-h-[44px]">К карте и остановкам</a>
          </div>}
          <p className="text-muted-foreground text-sm lg:text-base max-w-2xl leading-relaxed whitespace-pre-line mb-8">
            {routePassportIntro(route)}
          </p>

          <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted-foreground mb-8">
            <div className="flex items-center gap-2">
              <Clock size={14} />
              <span>
                {route.geometry?.durationMinutesMin
                  ? formatWalkingDuration(
                      route.geometry.durationMinutesMin,
                      route.geometry.durationMinutesMax
                    )
                  : formatDuration(route.duration)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={14} />
              <span>
                {route.geometry?.distanceMeters
                  ? formatRouteDistance(route.geometry.distanceMeters)
                  : route.distance > 0 ? `${route.distance} км` : "Расстояние уточняется"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Footprints size={14} />
              <span>{route.pointsCount} точек</span>
            </div>
            <div>
              <span className="text-foreground/70">Сложность: </span>
              {ROUTE_DIFFICULTY_LABELS[route.difficulty]}
            </div>
          </dl>

          {savePublicRoute && (explorerPilot
            ? <div className="mb-4"><SaveControl target={{kind:"route",id:String(route.id)}} myLabel="Мои сохранённые" extraAction={<ShareButton kind="route" slug={route.slug} title={route.title} />}/></div>
            : <><SaveControl target={{kind:"route",id:String(route.id)}} />
              <div className="mb-4"><ShareButton kind="route" slug={route.slug} title={route.title} /></div></>)}
          <div className="flex flex-col sm:flex-row gap-3">
            {route.isGuidedAvailable !== false && (
              guideHref.startsWith("#") ? (
                <a
                  href={guideHref}
                  className={"sh-button "+(explorerPilot?"sh-button--secondary":"sh-button--primary")+" text-sm font-medium transition-colors duration-200"}
                >
                  {route.bookingCta || "Пройти с Алёной"}
                </a>
              ) : (
                <Link
                  href={guideHref}
                  className={"sh-button "+(explorerPilot?"sh-button--secondary":"sh-button--primary")+" text-sm font-medium transition-colors duration-200"}
                >
                  {route.bookingCta || "Пройти с Алёной"}
                </Link>
              )
            )}
            {!explorerPilot&&route.isSelfGuided !== false && (
              <button
                type="button"
                onClick={scrollToPoints}
                className="inline-flex h-11 items-center justify-center gap-2 border border-border px-6 text-sm font-medium text-foreground hover:bg-muted transition-colors duration-200"
              >
                Список остановок
              </button>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="route-points" className="border-b border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-8 lg:py-12">
          <h2 id="route-points" tabIndex={explorerPilot?-1:undefined} className="type-section-title mb-6 scroll-mt-24 w-fit max-w-full"><ManagedText field="walks_routedetailcli_01" /></h2>
          {offlineSheet && <div className="mb-4"><OfflineRouteDownload sheet={offlineSheet}/></div>}
          {explorerPilot?<R1RouteExplorer route={route} selfGuidedPassage={passagePlacement.integrated ? (passagePlacement.showIntegratedHeading ? "heading" : "compact") : undefined}/>:<>
            {route.points.length > 0 && (
              <div className="mb-6">
                {route.geometry?.showRouteLine === false && <p className="mb-3 text-sm text-muted-foreground">Отмечены только ориентиры. Линия пешеходного маршрута пока не проверена.</p>}
                <RouteMap mode="detail" route={route} className="h-[360px]" />
              </div>
            )}
            <RoutePointsList points={route.points} />
          </>}
        </div>
      </section>

      {passagePlacement.showSeparateSection && <section className="border-b border-border" data-route-passage-section>
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-12 lg:py-16">
          <h2 className="text-xl font-medium mb-6"><ManagedText field="walks_routedetailcli_02" /></h2>
          <RoutePassageBlock
            route={route}
            guidedHref={guideHref}
            omitSelfGuided={passagePlacement.integrated}
          />
        </div>
      </section>}

      {(route.type === "paid" || route.isGuidedAvailable !== false) && <section className="bg-muted/30">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-12 lg:py-16">
          <RouteSalesBlock route={route} />
        </div>
      </section>}

      {relatedSouvenirs.length > 0 && (
        <section className="border-b border-border">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-12 lg:py-16">
            <RelatedSouvenirsBlock products={relatedSouvenirs} />
          </div>
        </section>
      )}

      {similar.length > 0 && (
        <section className="border-t border-border">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-12 lg:py-16">
            <h2 className="text-xl font-medium mb-8"><ManagedText field="walks_routedetailcli_03" /></h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((r) => (
                <RouteVisualCard key={r.id} route={r} coverAlt={r.coverAlt} coverCredit={r.coverCredit} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
