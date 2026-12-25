/** Runtime-only public JS3 configuration; no preflight provider fetch or automatic retry. */
import type * as Ymaps3 from "@yandex/ymaps3-types";
import { PILOT_MAP_PATH } from './public-map-config';
export type Ymaps3Api = typeof Ymaps3;

let loadPromise: Promise<Ymaps3Api> | null = null;

function loadScript(key: string): Promise<Ymaps3Api> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timer = window.setTimeout(() => fail(), 15000);
    function fail() {
      window.clearTimeout(timer);
      script.remove();
      reject(new Error("Map unavailable"));
    }
    script.src = "https://api-maps.yandex.ru/v3/?apikey=" + encodeURIComponent(key) + "&lang=ru_RU";
    script.async = true;
    script.referrerPolicy = "strict-origin-when-cross-origin";
    script.onerror = fail;
    script.onload = () => {
      if (!window.ymaps3) { fail(); return; }
      window.ymaps3.ready.then(() => {
        window.clearTimeout(timer);
        resolve(window.ymaps3);
      }).catch(fail);
    };
    document.head.appendChild(script);
  });
}

export function loadYandexMaps(): Promise<Ymaps3Api> {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser required"));
  if (window.location.pathname !== PILOT_MAP_PATH) return Promise.reject(new Error("Map unavailable"));
  // Deliberately retain rejected promise for this document: no repeated quota requests.
  if (!loadPromise) loadPromise = (async () => {
    const response = await fetch("/api/public/map-config", {
      credentials: "same-origin", cache: "no-store",
      referrerPolicy: "strict-origin-when-cross-origin",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Map unavailable");
    const { key } = await response.json() as { key?: unknown };
    if (typeof key !== "string" || !/^[a-f0-9-]{36}$/i.test(key)) throw new Error("Map unavailable");
    return loadScript(key);
  })();
  return loadPromise;
}

export function yandexMapsErrorMessage(): string {
  return "Интерактивная карта сейчас недоступна. Схема и список остановок доступны ниже.";
}