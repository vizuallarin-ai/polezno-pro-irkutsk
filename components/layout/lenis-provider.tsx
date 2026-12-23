"use client";

import { useEffect } from "react";
import type Lenis from "lenis";

/** Native scrolling is always available, including throughout hydration. */
export function LenisProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const eligible = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let generation = 0;
    let active: Lenis | undefined;
    let idle: number | undefined;
    let timer: number | undefined;
    function cancel() {
      generation++;
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
      if (timer !== undefined) window.clearTimeout(timer);
      active?.destroy();
      active = undefined;
    }
    function update() {
      cancel();
      if (!eligible.matches) return;
      const token = generation;
      const start = () => {
        void import("lenis").then(({ default: SmoothScroll }) => {
          if (token !== generation || !eligible.matches) return;
          active = new SmoothScroll({
            duration: 1.2,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            smoothWheel: true,
            autoRaf: true,
          });
        }).catch(() => { /* Keep native scrolling on a failed optional import. */ });
      };
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(start, { timeout: 1500 });
      else timer = window.setTimeout(start, 200);
    }
    eligible.addEventListener("change", update);
    update();
    return () => { eligible.removeEventListener("change", update); cancel(); };
  }, []);
  return <>{children}</>;
}
