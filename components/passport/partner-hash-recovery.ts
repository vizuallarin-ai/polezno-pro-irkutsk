type HistoryIntent = { key: string; away: boolean };
const INTENT_KEY = "irkportal:passport-stamp-history:v1";

function readIntentRecords(storage: Storage): HistoryIntent[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(INTENT_KEY) || "[]");
    return Array.isArray(value) ? value.filter((row): row is HistoryIntent =>
      !!row && typeof row.key === "string" && row.key.length <= 160 && typeof row.away === "boolean"
    ).slice(-16) : [];
  } catch { return []; }
}

/**
 * Native fragment navigation is primary. A cached stylesheet can arrive after
 * the browser restores a history position against the temporary short page.
 * Recover only exact initial stamp or native partner catalog jumps, never subsequent scrolling.
 */
export function recoverInitialPartnerHash(view: Window): (() => void) | undefined {
  const hash = view.location.hash;
  const catalog = hash === "#partners";
  if (!catalog && !/^#stamp-[1-9]\d*$/.test(hash)) return;

  const doc = view.document;
  const nav = view.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const historyNavigation = nav?.type === "reload" || nav?.type === "back_forward";
  const userEvents = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  let frame: number | undefined;
  let retry: number | undefined;
  let deadline: number | undefined;
  let collapsedMaximum: number | undefined;
  let pending = true;
  let disposed = false;

  function targetAnchor() {
    const target = doc.getElementById(hash.slice(1));
    const selector = catalog
      ? '[data-sh-template="passport"] section#partners[data-partner-catalog-section]'
      : '[data-sh-template="passport"] article[data-partner-catalog-card]';
    return target?.matches(selector) ? target : null;
  }

  // A catalog section is much taller than a card. Its heading is the anchor's
  // actual landmark: scrolling elsewhere inside the same section is user intent.
  function landmark(target: HTMLElement) {
    return catalog ? target.querySelector("h2") : target;
  }

  function layoutReady(target: HTMLElement) {
    return target.getBoundingClientRect().height > 0 &&
      (landmark(target)?.getBoundingClientRect().height ?? 0) > 0 &&
      parseFloat(view.getComputedStyle(target).scrollMarginTop) > 0;
  }

  // This state lives solely in this browser tab and distinguishes a native
  // history entry we saw anchored from one the visitor deliberately left.
  // No position, identity, analytics, URL query, cookie or server write.
  const navigation = (view as Window & { navigation?: { currentEntry?: { key?: string } } }).navigation;
  const entryKey = hash + ":" + (navigation?.currentEntry?.key || "");
  let storage: Storage | undefined;
  if (targetAnchor()) {
    try { storage = view.sessionStorage; } catch { /* Storage is optional. */ }
  }
  const priorAway = historyNavigation && storage ?
    readIntentRecords(storage).find(row => row.key === entryKey)?.away : undefined;
  let interacted = priorAway === true;

  function detach() {
    for (const event of userEvents) view.removeEventListener(event, onIntent, true);
    view.removeEventListener("hashchange", dispose, true);
    view.removeEventListener("pagehide", onPageHide, true);
  }

  function stopRecovery() {
    if (!pending) return;
    pending = false;
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    if (retry !== undefined) view.clearTimeout(retry);
    if (deadline !== undefined) view.clearTimeout(deadline);
    view.removeEventListener("load", ready);
    if (!storage) detach();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopRecovery();
    detach();
  }

  function onIntent() {
    interacted = true;
    stopRecovery();
  }

  function onPageHide() {
    stopRecovery();
    const target = targetAnchor();
    if (!storage || view.location.hash !== hash || !target) return;
    const rect = landmark(target)?.getBoundingClientRect();
    const away = interacted && (rect && layoutReady(target) ?
      (rect.top >= view.innerHeight || rect.bottom <= 0) : priorAway === true);
    try {
      const records = readIntentRecords(storage).filter(row => row.key !== entryKey);
      storage.setItem(INTENT_KEY, JSON.stringify([...records.slice(-15), { key: entryKey, away }]));
    } catch { /* Keep native behavior if storage is unavailable or full. */ }
  }

  function rememberCollapsedMaximum() {
    const target = targetAnchor();
    if (!target || layoutReady(target)) return;
    const maximum = Math.max(0, doc.documentElement.scrollHeight - view.innerHeight);
    if (maximum > 2 && maximum <= view.innerHeight) collapsedMaximum = maximum;
  }

  function recover() {
    if (!pending || disposed) return;
    if (view.location.hash !== hash) { dispose(); return; }
    const target = targetAnchor();
    if (!target) { stopRecovery(); return; }
    if (!layoutReady(target)) {
      rememberCollapsedMaximum();
      retry = view.setTimeout(schedule, 60);
      return;
    }
    const y = Math.abs(view.scrollY);
    const clamped = collapsedMaximum !== undefined && Math.abs(y - collapsedMaximum) <= 2;
    const firstScreen = y <= view.innerHeight;
    const knownAnchorRestore = historyNavigation && priorAway === false && firstScreen;
    const missedInitial = !historyNavigation && y <= 2;
    stopRecovery();
    if (priorAway !== true && (clamped || missedInitial || knownAnchorRestore) &&
      (landmark(target)?.getBoundingClientRect().top ?? -Infinity) >= view.innerHeight) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function schedule() {
    if (!pending || disposed) return;
    frame = view.requestAnimationFrame(() => {
      if (pending && !disposed) frame = view.requestAnimationFrame(recover);
    });
  }

  function ready() {
    if (!pending || disposed) return;
    rememberCollapsedMaximum();
    deadline = view.setTimeout(stopRecovery, 2500);
    schedule();
  }

  for (const event of userEvents) view.addEventListener(event, onIntent, { capture: true, passive: true });
  view.addEventListener("hashchange", dispose, { capture: true, passive: true });
  view.addEventListener("pagehide", onPageHide, { capture: true, passive: true });
  rememberCollapsedMaximum();
  if (priorAway === true) stopRecovery();
  else if (doc.readyState === "complete") ready();
  else view.addEventListener("load", ready, { once: true });
  return dispose;
}
