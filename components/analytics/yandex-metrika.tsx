"use client";
import { campaignForVisit, CAMPAIGN_CHANGE } from "@/lib/lead-campaign";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { analyticsPageUrl, hasAnalyticsConsent, CONSENT_KEY, METRIKA_ID, trackAnalyticsEvent } from "@/lib/analytics-events";

type Counter = ((id: number, method: string, ...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
type CounterWindow = Window & { ym?: Counter; __irkportalFlushMetrikaQueue?: () => void };

function initialize(w: CounterWindow) {
  if (!w.ym) {
    const queue: Counter = (...args) => { (queue.a ??= []).push(args); };
    queue.l = Date.now();
    w.ym = queue;
  }
  if (!document.getElementById("irkportal-metrika-script")) {
    const script = document.createElement("script");
    script.id = "irkportal-metrika-script";
    script.src = "https://mc.yandex.ru/metrika/tag.js";
    script.async = true;
    script.referrerPolicy = "no-referrer";
    document.head.append(script);
  }
  w.ym(METRIKA_ID, "init", { defer: true, webvisor: false, clickmap: false, trackLinks: false, sendTitle: false });
  w.__irkportalFlushMetrikaQueue?.();
}

export function YandexMetrikaHead() {
  const path = usePathname();
  const [choice, setChoice] = useState<string | null>(null);
  const initialized = useRef(false);
  const lastHit = useRef("");
  const referrer = useRef("");
  useEffect(() => {
    const sync = () => {
      try { setChoice(localStorage.getItem(CONSENT_KEY) || "pending"); }
      catch { setChoice("unavailable"); }
    };
    sync();
    const changed = (event: StorageEvent) => { if (!event.key || event.key === CONSENT_KEY) sync(); };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  useEffect(() => {
    if (choice === null) return;
    try {
      campaignForVisit(window.sessionStorage, choice === "yes" && hasAnalyticsConsent(), window.location.href);
      window.dispatchEvent(new Event(CAMPAIGN_CHANGE));
    } catch { /* no campaign if storage is unavailable */ }
  }, [choice, path]);
  useEffect(() => {
    if (choice !== "yes" || !METRIKA_ID) return;
    const w = window as CounterWindow;
    if (!initialized.current) { initialize(w); initialized.current = true; }
    const url = analyticsPageUrl(location.href);
    if (lastHit.current === url) return;
    lastHit.current = url;
    let origin = "";
    try { origin = new URL(document.referrer).origin; } catch {}
    w.ym?.(METRIKA_ID, "hit", url, { referer: referrer.current || origin });
    referrer.current = url;
  }, [choice, path]);
  useEffect(() => {
    if (choice !== "yes") return;
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.dataset.event) return;
      if (link.protocol === "tel:") trackAnalyticsEvent("phone_click", { cta: "phone" });
      else if (/^(t\.me|wa\.me|max\.ru)$/.test(link.hostname)) trackAnalyticsEvent("messenger_click", { cta: link.hostname.replace(".", "-") });
      else if (link.closest("#baikal")) trackAnalyticsEvent("baikal_interest", { sourceBlock: "baikal" });
      else if (link.pathname === "/business" && link.origin === location.origin) trackAnalyticsEvent("business_cta_click");
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [choice]);
  function save(next: "yes" | "no") {
    try { localStorage.setItem(CONSENT_KEY, next); }
    catch { setChoice("unavailable"); return; }
    if (next === "no") {
      try { campaignForVisit(window.sessionStorage, false); } catch { /* unavailable */ }
      window.dispatchEvent(new Event(CAMPAIGN_CHANGE));
      if (choice === "yes") { location.reload(); return; }
    }
    setChoice(next);
  }
  if (!METRIKA_ID || choice === null || choice === "unavailable") return null;
  return <div role="region" id="analytics-preferences" className="mx-auto max-w-7xl px-6 py-3 text-sm text-muted-foreground" aria-label="Настройки аналитики">
    {choice === "pending" && <p>Разрешить аналитику посещений? Выбор можно изменить здесь. <a href="/privacy" className="underline">Политика конфиденциальности</a></p>}
    {choice !== "yes" && <button className="mr-4 min-h-11 underline" onClick={() => save("yes")}>Разрешить аналитику</button>}
    {choice !== "no" && <button className="min-h-11 underline" onClick={() => save("no")}>{choice === "yes" ? "Отключить аналитику" : "Продолжить без аналитики"}</button>}
  </div>;
}
