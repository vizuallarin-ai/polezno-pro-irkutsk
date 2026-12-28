"use client";

import { R1InteractiveAtlas } from "./r1-interactive-atlas";
import { hasRouteAtlasExplorer } from "@/lib/route-geometry/route-atlas-presentation";
import { LandmarkScheme } from "@/components/routes/landmark-scheme";
import { useEffect, useRef, useCallback, useState, useMemo } from "react";
import type { MapRoute } from "@/types/map";
import type { Route, RoutePoint } from "@/lib/data/routes";
import { routeToMapRoute } from "@/lib/route-adapters";
import { ROUTE_CATEGORY_COLORS } from "@/types/map";
import { cn } from "@/lib/utils";
import {
  IRKUTSK_CENTER_LNG_LAT,
  IRKUTSK_ZOOM,
  boundsFromLngLatCoords,
} from "@/lib/map-config";
import { loadYandexMaps, yandexMapsErrorMessage } from "@/lib/yandex-maps-loader";

interface RoutesOverviewMapProps {
  mode: "overview";
  mapRoutes: MapRoute[];
  activeRouteId?: string | null;
  onRouteSelect?: (route: MapRoute | null) => void;
  className?: string;
}

interface RouteDetailMapProps {
  mode: "detail";
  route: Route;
  activePointId?: string | null;
  onPointSelect?: (point: RoutePoint | null) => void;
  className?: string;
}

export type RouteMapProps = RoutesOverviewMapProps | RouteDetailMapProps;

type YMapInstance = {
  addChild: (child: unknown) => void;
  removeChild: (child: unknown) => void;
  setLocation: (location: {
    center?: [number, number];
    zoom?: number;
    bounds?: [[number, number], [number, number]];
    duration?: number;
  }) => void;
  destroy?: () => void;
};

export function RouteMap(props: RouteMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<YMapInstance | null>(null);
  const layersRef = useRef<unknown[]>([]);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [requested, setRequested] = useState(false);

  const mode = props.mode;
  const className = props.className;
  const mapRoutes = mode === "overview" ? props.mapRoutes : undefined;
  const detailRoute = mode === "detail" ? props.route : undefined;
  const localAtlas=Boolean(detailRoute&&hasRouteAtlasExplorer(detailRoute));
  const activeRouteId =
    mode === "overview" ? (props.activeRouteId ?? null) : detailRoute?.id ?? null;
  const activePointId = mode === "detail" ? (props.activePointId ?? null) : null;
  const onRouteSelect = mode === "overview" ? props.onRouteSelect : undefined;
  const onPointSelect = mode === "detail" ? props.onPointSelect : undefined;

  const routes: MapRoute[] = useMemo(
    () =>
      mode === "overview"
        ? (mapRoutes ?? [])
        : detailRoute&&!localAtlas
          ? [routeToMapRoute(detailRoute)]
          : [],
    [mode, mapRoutes, detailRoute, localAtlas]
  );

  const drawRoutesRef = useRef<() => Promise<void>>(async () => {});

  const clearLayers = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const child of layersRef.current) {
      try {
        map.removeChild(child);
      } catch {
        /* already removed */
      }
      (child as { destroy?: () => void }).destroy?.();
    }
    layersRef.current = [];
  }, []);

  const drawRoutes = useCallback(async () => {
    const map = mapRef.current;
    if (!map) return;

    try {
      const ymaps3 = await loadYandexMaps();
      const { YMapFeature, YMapMarker, YMapListener } = ymaps3;

      clearLayers();

      if (mode === "overview" && onRouteSelect) {
        const listener = new YMapListener({
          layer: "any",
          onClick: () => onRouteSelect(null),
        });
        map.addChild(listener);
        layersRef.current.push(listener);
      }

      for (const route of routes) {
        const isActive = route.id === activeRouteId;
        const color =
          route.lineColor || ROUTE_CATEGORY_COLORS[route.category] || "#0B3D5C";
        const isDetail = mode === "detail";
        const coordinates = (route.geoLine?.coordinates ?? []) as [number, number][];
        const highlighted = isActive || isDetail;

        if (coordinates.length >= 2 && mode === "detail") {
          const start = coordinates[0];
          const end = coordinates[coordinates.length - 1];
          const endpoints = [
            { coord: start, letter: "A", title: "Начало маршрута", fill: "#2C5F4A" },
            { coord: end, letter: "B", title: "Конец маршрута", fill: "#7A2E2E" },
          ];
          for (const point of endpoints) {
            const el = document.createElement("div");
            el.title = point.title;
            el.style.cssText = `
              min-width:18px;height:18px;border-radius:999px;padding:0 5px;
              background:${point.fill};
              border:2px solid #FAF9F7;color:#FAF9F7;font-size:8px;font-weight:700;
              display:flex;align-items:center;justify-content:center;
              box-shadow:0 1px 3px rgba(0,0,0,0.25);
            `;
            el.textContent = point.letter;
            const endpointMarker = new YMapMarker({ coordinates: point.coord }, el);
            map.addChild(endpointMarker);
            layersRef.current.push(endpointMarker);
          }
        }

        if (coordinates.length >= 2) {
          const routeClick =
            mode === "overview" && onRouteSelect
              ? {
                  onFastClick: () => onRouteSelect(route),
                }
              : {};

          const bgLine = new YMapFeature({
            id: `bg-${route.id}`,
            geometry: { type: "LineString", coordinates },
            style: {
              stroke: [
                {
                  color: "#FAF9F7",
                  width: highlighted ? 8 : 5,
                },
              ],
            },
            ...routeClick,
          });

          const line = new YMapFeature({
            id: `line-${route.id}`,
            geometry: { type: "LineString", coordinates },
            style: {
              stroke: [
                {
                  color: highlighted ? color : "#9CA3AF",
                  width: highlighted ? 4 : 2,
                },
              ],
            },
            ...routeClick,
          });

          map.addChild(bgLine);
          map.addChild(line);
          layersRef.current.push(bgLine, line);
        }

        if (route.places) {
          for (const place of route.places) {
            const isPointActive = activePointId === place.id;
            const pointColor = isPointActive
              ? color
              : highlighted
                ? color
                : "#9CA3AF";

            const order =
              mode === "detail" && detailRoute
                ? detailRoute.points.find((p) => p.id === place.id)?.order
                : undefined;

            const size = mode === "detail" ? (isPointActive ? 28 : 24) : (isPointActive ? 14 : 10);
            const el = document.createElement("div");
            el.title = place.title;
            el.style.cssText = `
              width:${size}px;height:${size}px;border-radius:50%;
              background:${pointColor};border:2px solid #FAF9F7;
              box-shadow:0 1px 3px rgba(0,0,0,0.3);cursor:pointer;
              display:flex;align-items:center;justify-content:center;
              font-size:9px;font-weight:600;color:#FAF9F7;
              transform:scale(${isPointActive ? 1.15 : 1});
            `;
            if (order) el.textContent = String(order);

            const marker = new YMapMarker(
              {
                coordinates: [place.coordinates.lng, place.coordinates.lat],
                ...(mode === "detail" && onPointSelect && detailRoute
                  ? {
                      onFastClick: () => {
                        const fullPoint = detailRoute.points.find(
                          (p) => p.id === place.id
                        );
                        if (fullPoint) onPointSelect(fullPoint);
                      },
                    }
                  : {}),
              },
              el
            );

            map.addChild(marker);
            layersRef.current.push(marker);
          }
        }
      }

      const allCoords: [number, number][] = [];
      for (const r of routes) {
        r.geoLine?.coordinates?.forEach((c) => {
          allCoords.push(c as [number, number]);
        });
        for (const p of r.places ?? []) allCoords.push([p.coordinates.lng, p.coordinates.lat]);
      }

      if (mode === "detail" && allCoords.length > 0) {
        const bounds = boundsFromLngLatCoords(allCoords);
        if (bounds) map.setLocation({ bounds, duration: 300 });
      } else if (mode === "overview" && activeRouteId) {
        const active = routes.find((r) => r.id === activeRouteId);
        const coords = [...(active?.geoLine?.coordinates ?? []), ...(active?.places ?? []).map(p => [p.coordinates.lng, p.coordinates.lat])] as [number, number][];
        if (coords?.length) {
          const bounds = boundsFromLngLatCoords(coords);
          if (bounds) map.setLocation({ bounds, duration: 300 });
        }
      } else if (allCoords.length > 0) {
        const bounds = boundsFromLngLatCoords(allCoords);
        if (bounds) map.setLocation({ bounds, duration: 300 });
      }
    } catch {
      setMapError(yandexMapsErrorMessage());
    }
  }, [
    mode,
    routes,
    activeRouteId,
    activePointId,
    onRouteSelect,
    onPointSelect,
    detailRoute,
    clearLayers,
  ]);

  useEffect(() => {
    drawRoutesRef.current = drawRoutes;
  }, [drawRoutes]);

  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!mapContainer.current || mapRef.current) return;

      try {
        const ymaps3 = await loadYandexMaps();
        if (cancelled || !mapContainer.current) return;

        const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer } = ymaps3;

        const map = new YMap(
          mapContainer.current,
          {
            location: {
              center: IRKUTSK_CENTER_LNG_LAT,
              zoom: IRKUTSK_ZOOM,
            },
            showScaleInCopyrights: true,
          },
          [
            new YMapDefaultSchemeLayer({ theme: "light" }),
            new YMapDefaultFeaturesLayer({}),
          ]
        ) as unknown as YMapInstance;

        mapRef.current = map;
        setMapError(null);
        setMapReady(true);
      } catch {
        if (!cancelled) {
          setMapError(yandexMapsErrorMessage());
        }
      }
    }

    if (requested) void initMap();

    return () => {
      cancelled = true;
      clearLayers();
      mapRef.current?.destroy?.();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [clearLayers, requested]);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      if (!cancelled) void drawRoutesRef.current();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [mapReady, mode, routes, activeRouteId, activePointId, detailRoute]);

  if (mode === "detail" && detailRoute && localAtlas) return <R1InteractiveAtlas points={detailRoute.points} activePointId={activePointId} onPointSelect={onPointSelect}/>;
  if (mode === "detail" && detailRoute && (!requested || mapError)) {
    const pilot = detailRoute.slug === "sekrety-karla-marksa-chast-1";
    return <div>
      {pilot && !mapError && <button type="button" onClick={() => setRequested(true)}
        className="mb-3 rounded-lg bg-baikal px-4 py-3 font-semibold text-white">
        Открыть интерактивную карту
      </button>}
      {mapError && <p role="status" className="mb-3 text-sm text-muted-foreground">{mapError}</p>}
      <LandmarkScheme points={detailRoute.points} osmCoordinates={pilot} staticMap={pilot} mapUnavailable={detailRoute.isSelfGuided !== false&&!pilot} />
    </div>;
  }
  if (!requested || mapError) return <p role="status" className="p-4 text-sm text-muted-foreground">Интерактивная карта сейчас недоступна.</p>;
  return (
    <div className="relative">
    {!mapReady && <div role="status"><p className="mb-3 text-sm">Загрузка карты…</p>{detailRoute && <LandmarkScheme points={detailRoute.points} osmCoordinates staticMap={detailRoute.slug==="sekrety-karla-marksa-chast-1"} />}</div>}
    <div
      ref={mapContainer}
      className={cn("w-full h-full min-h-[280px] yandex-map", className, !mapReady && "absolute inset-0 invisible")}
      role="region"
      aria-label={
        mode === "detail" && detailRoute
          ? `Карта маршрута ${detailRoute.title}`
          : "Карта маршрутов по Иркутску"
      }
    />
    </div>
  );
}
