"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  GUEST_KEY,
  MAX_SAVED,
  parseCatalog,
  parseSaved,
  saveRef,
  type Ref,
} from "@/lib/traveler/guest";
const EVENT = "irkportal:guest-saved-changed";
export async function fetchPublicCatalog(signal?: AbortSignal) {
  const response = await fetch("/api/public/traveler-catalog", {
    signal,
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw Error("catalog");
  return parseCatalog(await response.json());
}
const BOOT = Symbol("hydration"),
  DENIED = Symbol("storage denied");
type Snapshot = string | null | typeof BOOT | typeof DENIED;
function getSnapshot(): Snapshot {
  try {
    return window.localStorage.getItem(GUEST_KEY);
  } catch {
    return DENIED;
  }
}
function listen(cb: () => void) {
  function storage(e: StorageEvent) {
    if (e.key === null || e.key === GUEST_KEY) cb();
  }
  window.addEventListener("storage", storage);
  window.addEventListener(EVENT, cb);
  window.addEventListener("pageshow", cb);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("pageshow", cb);
  };
}
function notify() {
  window.dispatchEvent(new Event(EVENT));
}
export function useSaved() {
  const snapshot = useSyncExternalStore<Snapshot>(
    listen,
    getSnapshot,
    () => BOOT,
  );
  const [writeProblem, setProblem] = useState("");
  const refs = useMemo(() => {
    if (typeof snapshot === "symbol") return null;
    try {
      return parseSaved(snapshot);
    } catch {
      return null;
    }
  }, [snapshot]);
  const readProblem =
    refs === null && snapshot !== BOOT
      ? "Не удалось прочитать список. Проверьте настройки хранения данных в браузере или очистите список на этом устройстве."
      : "";
  const problem = writeProblem || readProblem;
  function refresh() {
    setProblem("");
    notify();
  }
  const change = (ref: Ref, add: boolean) => {
    try {
      saveRef(window.localStorage, ref, add);
      setProblem("");
      notify();
      return true;
    } catch (e) {
      setProblem(
        e instanceof Error && e.message === "full"
          ? "Список заполнен (до " +
              MAX_SAVED +
              " записей). Уберите одно место или маршрут."
          : "Браузер не записал изменение. Проверьте, разрешено ли хранение данных, и попробуйте ещё раз.",
      );
      return false;
    }
  };
  const clear = () => {
    try {
      window.localStorage.removeItem(GUEST_KEY);
      notify();
      return true;
    } catch {
      setProblem("Очистить список не удалось. Проверьте разрешения браузера.");
      return false;
    }
  };
  return { refs, problem, refresh, change, clear };
}
