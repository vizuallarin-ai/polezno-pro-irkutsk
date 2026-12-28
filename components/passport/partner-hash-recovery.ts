/**
 * Native fragment navigation is the primary path. Recover only a missed
 * initial stamp jump, including when a browser clamps history restoration to
 * the bottom of the temporary, unstyled document before its layout expands.
 */
export function recoverInitialPartnerHash(view: Window): (() => void) | undefined {
  const hash = view.location.hash;
  if (!/^#stamp-[1-9]\d*$/.test(hash)) return;

  const doc = view.document;
  const nav = view.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const historyNavigation = nav?.type === "reload" || nav?.type === "back_forward";
  const cancelEvents = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange", "pagehide"] as const;
  let frame: number | undefined;
  let retry: number | undefined;
  let deadline: number | undefined;
  let collapsedMaximum: number | undefined;
  let ended = false;

  function stop() {
    if (ended) return;
    ended = true;
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    if (retry !== undefined) view.clearTimeout(retry);
    if (deadline !== undefined) view.clearTimeout(deadline);
    view.removeEventListener("load", ready);
    for (const event of cancelEvents) view.removeEventListener(event, stop, true);
  }

  function targetCard() {
    const target = doc.getElementById(hash.slice(1));
    return target?.matches('[data-sh-template="passport"] article[data-partner-catalog-card]') ? target : null;
  }

  function layoutReady(target: HTMLElement) {
    return target.getBoundingClientRect().height > 0 &&
      parseFloat(view.getComputedStyle(target).scrollMarginTop) > 0;
  }

  function rememberCollapsedMaximum() {
    const target = targetCard();
    if (!target || layoutReady(target)) return;
    const maximum = Math.max(0, doc.documentElement.scrollHeight - view.innerHeight);
    // Keep an observed, positive clamp limit of the first-screen document,
    // never infer clamping from an ordinary nonzero restored position alone.
    if (maximum > 2 && maximum <= view.innerHeight) collapsedMaximum = maximum;
  }

  function recover() {
    if (ended) return;
    if (view.location.hash !== hash) { stop(); return; }
    const target = targetCard();
    if (!target) { stop(); return; }
    if (!layoutReady(target)) {
      rememberCollapsedMaximum();
      retry = view.setTimeout(schedule, 60);
      return;
    }
    const y = Math.abs(view.scrollY);
    const clamped = collapsedMaximum !== undefined && Math.abs(y - collapsedMaximum) <= 2;
    const missedInitial = !historyNavigation && y <= 2;
    stop();
    if ((clamped || missedInitial) && target.getBoundingClientRect().top >= view.innerHeight) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function schedule() {
    if (ended) return;
    frame = view.requestAnimationFrame(() => {
      if (!ended) frame = view.requestAnimationFrame(recover);
    });
  }

  function ready() {
    if (ended) return;
    rememberCollapsedMaximum();
    // Allow native fragment/restoration work to settle. If the stylesheet has
    // not yet given the target its geometry, retry briefly, not indefinitely.
    deadline = view.setTimeout(stop, 2500);
    schedule();
  }

  for (const event of cancelEvents) view.addEventListener(event, stop, { capture: true, passive: true });
  rememberCollapsedMaximum();
  if (doc.readyState === "complete") ready();
  else view.addEventListener("load", ready, { once: true });
  return stop;
}
