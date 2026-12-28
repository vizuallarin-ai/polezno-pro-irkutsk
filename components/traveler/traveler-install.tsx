"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import styles from "./traveler-install.module.css";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type RegistrationStatus = "checking" | "ready" | "unavailable";
const DISPLAY_QUERY = "(display-mode: standalone)";
const SW_PATH = "/my/sw.js";
const SW_SCOPE = "/my";

function standalone() {
  return window.matchMedia(DISPLAY_QUERY).matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function subscribeDisplay(callback: () => void) {
  const query = window.matchMedia(DISPLAY_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function ourWorker(worker: ServiceWorker | null): worker is ServiceWorker {
  return !!worker && worker.scriptURL === new URL(SW_PATH, window.location.origin).href;
}

/** Render once on the canonical /my app shell. No data, analytics or owner SW interaction. */
export function TravelerInstall() {
  const inStandalone = useSyncExternalStore(subscribeDisplay, standalone, () => false);
  const [registration, setRegistration] = useState<RegistrationStatus>("checking");
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [applying, setApplying] = useState(false);
  const [note, setNote] = useState("");
  const requestedUpdate = useRef(false);
  const updateTimeout = useRef<number | undefined>(undefined);

  useEffect(() => {
    let active = true;
    let current: ServiceWorkerRegistration | null = null;
    let lastCheck = 0;
    const workerCleanups: (() => void)[] = [];
    if (window.location.pathname !== SW_SCOPE || window.location.search) {
      queueMicrotask(() => { if (active) setRegistration("unavailable"); });
      return () => { active = false; };
    }
    const capture = (event: Event) => {
      const candidate = event as InstallPrompt;
      if (typeof candidate.prompt !== "function") return;
      event.preventDefault();
      setPrompt(candidate);
    };
    const completed = () => {
      setInstalled(true);
      setPrompt(null);
      setNote("Приложение установлено.");
    };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", completed);

    const clearTimer = () => {
      if (updateTimeout.current !== undefined) window.clearTimeout(updateTimeout.current);
      updateTimeout.current = undefined;
    };
    const controllerChanged = () => {
      refreshWaiting();
      if (!requestedUpdate.current || !ourWorker(navigator.serviceWorker.controller)) return;
      requestedUpdate.current = false;
      clearTimer();
      window.location.reload();
    };
    const refreshWaiting = () => {
      if (!active || !current) return;
      const activeWorker = ourWorker(current.active) && current.active.state === "activated";
      if (activeWorker) setRegistration("ready");
      else if (!current.installing && !current.waiting) setRegistration("unavailable");
      setWaiting(activeWorker && ourWorker(current.waiting) ? current.waiting : null);
    };
    const trackInstalling = () => {
      if (!active || !current?.installing) return;
      const worker = current.installing;
      const changed = () => {
        if (["installed", "activated", "redundant"].includes(worker.state)) refreshWaiting();
      };
      worker.addEventListener("statechange", changed);
      workerCleanups.push(() => worker.removeEventListener("statechange", changed));
    };
    const check = () => {
      if (!current || document.visibilityState !== "visible" || Date.now() - lastCheck < 30 * 60 * 1000) return;
      lastCheck = Date.now();
      void current.update().catch(() => undefined);
    };
    if (window.isSecureContext && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", controllerChanged);
      navigator.serviceWorker.register(SW_PATH, { scope: SW_SCOPE, updateViaCache: "none" })
        .then(value => {
          if (!active) return;
          if (value.scope !== new URL(SW_SCOPE, window.location.origin).href ||
              ![value.installing, value.waiting, value.active].some(ourWorker)) {
            setRegistration("unavailable");
            return;
          }
          current = value;
          current.addEventListener("updatefound", trackInstalling);
          trackInstalling();
          refreshWaiting();
          lastCheck = Date.now();
          document.addEventListener("visibilitychange", check);
        })
        .catch(() => { if (active) setRegistration("unavailable"); });
    } else {
      // Leave the web page usable where installation is unavailable.
      queueMicrotask(() => { if (active) setRegistration("unavailable"); });
    }
    return () => {
      active = false;
      requestedUpdate.current = false;
      clearTimer();
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", completed);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("controllerchange", controllerChanged);
      document.removeEventListener("visibilitychange", check);
      current?.removeEventListener("updatefound", trackInstalling);
      workerCleanups.forEach(cleanup => cleanup());
    };
  }, []);

  async function requestInstall() {
    if (!prompt || registration !== "ready") return;
    const candidate = prompt;
    setPrompt(null);
    try {
      await candidate.prompt();
      const choice = await candidate.userChoice;
      setNote(choice.outcome === "accepted"
        ? "Установка подтверждена в браузере."
        : "Установка отменена. Можно вернуться к ней позже.");
    } catch {
      setNote("Не удалось открыть установку. Проверьте меню браузера.");
    }
  }
  function applyUpdate() {
    if (!ourWorker(waiting) || applying) return;
    requestedUpdate.current = true;
    setApplying(true);
    setNote("Подготавливаем обновление приложения…");
    try {
      waiting.postMessage({ kind: "traveler-activate-update" });
      updateTimeout.current = window.setTimeout(() => {
        requestedUpdate.current = false;
        setApplying(false);
        setNote("Обновление пока не завершилось. Попробуйте снова.");
      }, 15000);
    } catch {
      requestedUpdate.current = false;
      setApplying(false);
      setNote("Не удалось обновить приложение. Попробуйте снова.");
    }
  }

  const inApp = inStandalone || installed;
  return (
    <section className={styles.install} aria-label="Установка Моего Иркутска">
      <div className={styles.copy}>
        <h2 className={styles.title}>{inApp ? "Мой Иркутск на устройстве" : "Мой Иркутск как приложение"}</h2>
        {!inApp && registration === "ready" && <p>Добавьте на главный экран для быстрого доступа. Для актуальных данных нужен интернет.</p>}
        {!inApp && registration === "unavailable" && <p>Установка сейчас недоступна в этом браузере. Продолжайте пользоваться сайтом.</p>}
        {!inApp && registration === "checking" && <p>Проверяем доступность установки.</p>}
        {!inApp && registration === "ready" && !prompt && <p>iPhone: Safari → Поделиться → «На экран Домой». На Android или компьютере откройте меню браузера и выберите установку, если она доступна.</p>}
        {inApp && <p>Приложение открывается отдельно; для актуальных данных нужен интернет.</p>}
        {waiting && <p>Доступна новая версия. Сохранённое останется на устройстве.</p>}
      </div>
      <div className={styles.actions}>
        {!inApp && registration === "ready" && prompt && <button type="button" onClick={() => void requestInstall()}>Установить приложение</button>}
        {waiting && <button type="button" disabled={applying} onClick={applyUpdate}>{applying ? "Обновляем…" : "Обновить приложение"}</button>}
      </div>
      {note && <p className={styles.note} role="status">{note}</p>}
    </section>
  );
}
