"use client";
import { campaignForVisit, CAMPAIGN_CHANGE } from "@/lib/lead-campaign";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createPortal, flushSync } from "react-dom";
import { useActionFormInViewport } from "@/components/layout/use-action-form-viewport";
import styles from "./consent-banner.module.css";
import { deferAutomaticConsentPrompt, isAutomaticConsentPromptDeferred, shouldDeferForCoveredForm, shouldDeferOnConsentInteraction, shouldShowConsentDock, type ConsentChoice } from "./consent-prompt-policy";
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

function readChoice(): ConsentChoice {
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    return stored === "yes" || stored === "no" ? stored : "pending";
  } catch { return "unavailable"; }
}

export function YandexMetrikaHead() {
  const path = usePathname();
  const [choice, setChoice] = useState<ConsentChoice | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [autoDeferred, setAutoDeferred] = useState(false);
  const deferredRef = useRef(false);
  const committedDeferredRef = useRef(false);
  const choiceRef = useRef<ConsentChoice | null>(null);
  const initialized = useRef(false);
  const lastHit = useRef("");
  const referrer = useRef("");
  const dockRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const formCovered = useActionFormInViewport(path);
  const enabled = METRIKA_ID > 0 && choice !== null && choice !== "unavailable";
  // Automatic consent is optional and must not interrupt a visitor's action.
  // The explicit footer setting remains available after document-local deferral.
  const showDock = shouldShowConsentDock({ enabled, choice, manualOpen, dismissed, formCovered, autoDeferred });

  useEffect(() => {
    const sync = () => {
      const next = readChoice();
      // A loaded counter could otherwise keep running in a second tab
      // after consent has been withdrawn elsewhere.
      if (initialized.current && next !== "yes") {
        location.reload();
        return;
      }
      choiceRef.current = next;
      setChoice(next);
    };
    sync();
    const changed = (event: StorageEvent) => { if (!event.key || event.key === CONSENT_KEY) sync(); };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);

  useEffect(() => { committedDeferredRef.current = autoDeferred; }, [autoDeferred]);

  const defer = useCallback((synchronous = false) => {
    if (deferredRef.current) {
      // A field/form may have scheduled the latch just before a real input.
      // Flush the still-pending state once; no repeated work after commit.
      if (synchronous && !committedDeferredRef.current) flushSync(() => setAutoDeferred(true));
      return;
    }
    deferAutomaticConsentPrompt(document);
    deferredRef.current = true;
    // Flush this one-time UI-only latch in native capture listeners,
    // never from effects or a programmatic focus callback.
    if (synchronous) flushSync(() => setAutoDeferred(true));
    else setAutoDeferred(true);
  }, []);

  useEffect(() => {
    if (shouldDeferForCoveredForm(choice, formCovered)) defer();
  }, [choice, formCovered, defer]);

  useEffect(() => {
    const check = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement &&
        !dockRef.current?.contains(active) &&
        active.matches("input:not([type=hidden]), textarea, select, [contenteditable=true]")) {
        // Editing is an engagement signal, not an analytics choice. Do not
        // reopen the automatic prompt when the field loses focus. If a
        // manually opened panel was left for an external field, close it.
        defer();
        setManualOpen(false);
      }
    };
    const beforeInteraction = (event: PointerEvent | KeyboardEvent | WheelEvent) => {
      if (shouldDeferOnConsentInteraction(choiceRef.current, dockRef.current !== null, event.isTrusted)) {
        defer(true);
      }
    };
    // A client navigation may remount the footer but it is still the same Document.
    if (isAutomaticConsentPromptDeferred(document)) defer();
    check();
    document.addEventListener("focusin", check, true);
    document.addEventListener("pointerdown", beforeInteraction, true);
    document.addEventListener("keydown", beforeInteraction, true);
    document.addEventListener("wheel", beforeInteraction, { capture: true, passive: true });
    return () => {
      document.removeEventListener("focusin", check, true);
      document.removeEventListener("pointerdown", beforeInteraction, true);
      document.removeEventListener("keydown", beforeInteraction, true);
      document.removeEventListener("wheel", beforeInteraction, true);
    };
  }, [defer]);

  useEffect(() => {
    if (!showDock || !dockRef.current) return;
    const root = document.documentElement;
    const dock = dockRef.current;
    const update = () => {
      const inset = Number.parseFloat(getComputedStyle(dock).bottom) || 16;
      // The panel and the floating utilities use the same bottom-safe area.
      // Include a little breathing space for the panel's own shadow.
      const size = Math.ceil(dock.offsetHeight + inset + 12);
      root.style.setProperty("--analytics-dock-space", `${size}px`);
      root.setAttribute("data-analytics-dock", "");
    };
    const observer = new ResizeObserver(update);
    observer.observe(dock);
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      root.removeAttribute("data-analytics-dock");
      root.style.removeProperty("--analytics-dock-space");
    };
  }, [showDock]);

  useEffect(() => {
    if (showDock && manualOpen) dockRef.current?.focus({ preventScroll: true });
  }, [showDock, manualOpen]);

  useEffect(() => {
    if (choice === null) return;
    try {
      campaignForVisit(window.sessionStorage, choice === "yes" && hasAnalyticsConsent(), window.location.href);
      window.dispatchEvent(new Event(CAMPAIGN_CHANGE));
    } catch { /* no campaign if storage is unavailable */ }
  }, [choice, path]);
  useEffect(() => {
    if (choice !== "yes" || !hasAnalyticsConsent() || !METRIKA_ID) return;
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

  function closeDock() {
    const restore = dockRef.current?.contains(document.activeElement);
    const target = manualOpen ? triggerRef.current : document.getElementById("main-content");
    setManualOpen(false);
    setDismissed(true);
    if (restore) requestAnimationFrame(() => target?.focus({ preventScroll: true }));
  }

  function save(next: "yes" | "no") {
    try { localStorage.setItem(CONSENT_KEY, next); }
    catch {
      choiceRef.current = "unavailable";
      setChoice("unavailable");
      closeDock();
      return;
    }
    if (next === "no") {
      try { campaignForVisit(window.sessionStorage, false); } catch { /* unavailable */ }
      window.dispatchEvent(new Event(CAMPAIGN_CHANGE));
      if (choice === "yes") { location.reload(); return; }
    }
    choiceRef.current = next;
    setChoice(next);
    closeDock();
  }
  if (!enabled) return null;
  return <>
    <button
      type="button"
      id="analytics-preferences"
      ref={triggerRef}
      className={styles.preferenceButton}
      aria-expanded={showDock}
      aria-controls={showDock ? "analytics-consent-banner" : undefined}
      onClick={() => { setManualOpen(true); setDismissed(false); }}
    >Настройки аналитики</button>
    {showDock && createPortal(
      <aside
        id="analytics-consent-banner"
        role="region"
        aria-labelledby="analytics-consent-title"
        aria-describedby="analytics-consent-description"
        ref={dockRef}
        tabIndex={-1}
        data-lenis-prevent=""
        className={styles.dock}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            closeDock();
          }
        }}
      >
        <div className={styles.copy}>
          <h2 id="analytics-consent-title" className={styles.heading}>
            {choice === "pending" ? "Используем аналитику, чтобы улучшать сайт" : "Настройки аналитики"}
          </h2>
          <p id="analytics-consent-description" className={styles.description}>
            {choice === "yes" ? "Сейчас аналитика разрешена. " : choice === "no" ? "Сейчас аналитика отключена. " : "Она необязательна. "}
            Выбор можно изменить в любой момент.{" "}
            <a href="/privacy" className={styles.privacy}>Политика конфиденциальности</a>
          </p>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.choice} aria-pressed={choice === "yes"} onClick={() => save("yes")}>Разрешить</button>
          <button type="button" className={styles.choice} aria-pressed={choice === "no"} onClick={() => save("no")}>Без аналитики</button>
        </div>
      </aside>,
      document.body
    )}
  </>;
}
