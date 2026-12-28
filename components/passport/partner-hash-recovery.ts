/**
 * Native fragment navigation is the primary path. Recover only the initial
 * passport-stamp jump if it was missed (e.g. layout was not ready yet).
 * Never take over subsequent navigation, restored positions or user scrolling.
 */
export function recoverInitialPartnerHash(view: Window): (() => void) | undefined {
  const hash = view.location.hash;
  if (!/^#stamp-[1-9]\d*$/.test(hash)) return;

  const doc = view.document;
  const cancelEvents = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange", "pagehide"] as const;
  let frame: number | undefined;
  let ended = false;

  function stop() {
    if (ended) return;
    ended = true;
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    view.removeEventListener("load", ready);
    for (const event of cancelEvents) view.removeEventListener(event, stop, true);
  }

  function recover() {
    if (ended) return;
    stop();
    if (view.location.hash !== hash || Math.abs(view.scrollY) > 2) return;

    const target = doc.getElementById(hash.slice(1));
    if (!target?.matches('[data-sh-template="passport"] article[data-partner-catalog-card]')) return;
    const rect = target.getBoundingClientRect();
    if (rect.height > 0 && rect.top >= view.innerHeight) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function ready() {
    if (ended) return;
    // Allow the browser's own load-time fragment and layout work to settle.
    frame = view.requestAnimationFrame(() => {
      if (!ended) frame = view.requestAnimationFrame(recover);
    });
  }

  for (const event of cancelEvents) view.addEventListener(event, stop, { capture: true, passive: true });
  if (doc.readyState === "complete") ready();
  else view.addEventListener("load", ready, { once: true });
  return stop;
}
