"use client";

import { useEffect, useState } from "react";

/** Do not obscure an existing interactive form with fixed utility controls.
 * Search/filter GET forms are not marked and keep their regular controls.
 */
export function useActionFormInViewport(pathname: string) {
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    let frame = 0;
    let forms = new Set<Element>();
    const viewport = window.visualViewport;
    const evaluate = () => {
      frame = 0;
      const active = document.activeElement;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      setCovered([...forms].some((form) => {
        if (form.contains(active)) return true;
        const rect = form.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 &&
          rect.top < bottom && rect.bottom > top;
      }));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(evaluate);
    };
    const observer = new IntersectionObserver(schedule);
    const scan = () => {
      const current = new Set(document.querySelectorAll("[data-action-form]"));
      for (const form of forms) if (!current.has(form)) observer.unobserve(form);
      for (const form of current) if (!forms.has(form)) observer.observe(form);
      forms = current;
      schedule();
    };
    const mutations = new MutationObserver(scan);
    // Newly rendered routes, conditional forms and modal forms can appear after layout.
    mutations.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    scan();
    return () => {
      observer.disconnect();
      mutations.disconnect();
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
    };
  }, [pathname]);
  return covered;
}
