"use client";

import { useEffect, useRef, useState } from "react";
import { loadYandexMaps } from "@/lib/yandex-maps-loader";
import type { PassportPartner } from "./passport-experience";

function coordinates(partner: PassportPartner): [number, number] | null {
  const { latitude, longitude } = partner;
  return latitude != null && longitude != null &&
    Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [longitude, latitude] : null;
}

export function partnerDirections(partner: PassportPartner): string | null {
  const point = coordinates(partner);
  const target = point ? [...point].reverse().join(",") : partner.address.trim();
  return target ? "https://yandex.ru/maps/?mode=routes&rtext=" + encodeURIComponent("~" + target) : null;
}

export function PassportPartnerMap({ partners }: { partners: PassportPartner[] }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const points = partners.flatMap(partner => {
    const position = coordinates(partner);
    return position ? [{ partner, position }] : [];
  });
  const pointCount = points.length;

  useEffect(() => {
    if (!host.current) return;
    const node = host.current;
    const markers = partners.flatMap(partner => {
      const position = coordinates(partner);
      return position ? [{ partner, position }] : [];
    });
    let active = true;
    let destroy: (() => void) | undefined;
    setFailed(false);
    loadYandexMaps().then(({ YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer, YMapMarker }) => {
      if (!active || !markers.length) return;
      const map = new YMap(node, { location: { center: markers[0].position, zoom: 13 }, behaviors: ["drag", "pinchZoom", "dblClick"] });
      destroy = () => map.destroy();
      map.addChild(new YMapDefaultSchemeLayer({})).addChild(new YMapDefaultFeaturesLayer({}));
      const pinCoordinates = markers.map(marker => marker.position);
      if (pinCoordinates.length > 1) {
        const xs = pinCoordinates.map(point => point[0]);
        const ys = pinCoordinates.map(point => point[1]);
        map.update({ location: { bounds: [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]] } });
      }
      markers.forEach(({ partner, position }, index) => {
        const pin = document.createElement("a");
        pin.href = "#stamp-" + partner.id;
        pin.setAttribute("aria-label", partner.name);
        pin.className = "grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-baikal font-semibold text-white shadow";
        pin.textContent = String(index + 1);
        map.addChild(new YMapMarker({ coordinates: position }, pin));
      });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; destroy?.(); };
  }, [partners]);

  if (!pointCount) return <p className="mt-5 rounded-lg bg-card p-4 text-foreground">Для найденных точек координаты пока не указаны. Адреса и маршруты доступны ниже.</p>;
  return <div className="mt-5">
    {failed && <p role="status" className="rounded-lg bg-card p-4 text-foreground">Карта сейчас недоступна. Адреса и маршруты доступны ниже.</p>}
    <div ref={host} role="region" aria-label="Карта точек получения печатей" hidden={failed}
      className="h-80 w-full overflow-hidden rounded-xl bg-muted" />
    {pointCount < partners.length && <p className="mt-3 rounded-lg bg-card p-3 text-sm text-foreground">На карте показаны точки с подтверждёнными координатами.</p>}
  </div>;
}
