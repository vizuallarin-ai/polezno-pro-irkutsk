"use client";

import { useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { Bookmark, Compass, Newspaper } from "lucide-react";
import { canSelectTravelerSection, travelerSection, travelerSectionChanged, type TravelerSection } from "@/lib/traveler/section-navigation";
import styles from "./traveler.module.css";

const sections = [
  { id: "current", label: "Актуальное", Icon: Newspaper },
  { id: "city", label: "Карта и места", Icon: Compass },
  { id: "saved", label: "Сохранённое", Icon: Bookmark },
] as const;

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener(travelerSectionChanged, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(travelerSectionChanged, onChange);
  };
}
const browserHash = () => window.location.hash;
const serverHash = () => null;

/** Keep the real section anchors and mounted local-state components. Only an
 * ordinary app navigation click is enhanced; native deep links, modified
 * clicks, history and the non-JS fallback keep their own browser behaviour. */
export function TravelerSections({ current, city, saved }: {
  current: ReactNode; city: ReactNode; saved: ReactNode;
}) {
  const hash = useSyncExternalStore<string | null>(subscribe, browserHash, serverHash);
  const active = hash === null ? null : travelerSection(hash);
  const panels = { current, city, saved };
  function choose(event: MouseEvent<HTMLAnchorElement>, id: TravelerSection) {
    if (!canSelectTravelerSection(event)) return;
    if (active === id && hash === "#" + id) { event.preventDefault(); return; }
    try {
      // pushState does not perform native fragment scrolling; popstate restores
      // the selected panel from the existing deep-link hash.
      window.history.pushState(null, "", "#" + id);
      event.preventDefault();
      window.dispatchEvent(new Event(travelerSectionChanged));
    } catch { /* Leave the real href usable if history is unavailable. */ }
  }
  return <div className={styles.sectionSwitcher} data-traveler-sections data-enhanced={active !== null ? "true" : undefined}>
    <nav className={styles.sectionNav} aria-label="Разделы Моего Иркутска">
      {sections.map(({ id, label, Icon }) =>
        <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}
          onClick={event => choose(event, id)}><Icon size={20} aria-hidden="true"/><span>{label}</span></a>)}
    </nav>
    <div className={styles.sectionSlot} data-traveler-section-slot>
      {sections.map(({ id }) => <div key={id} data-section-panel={id} className={styles.sectionPanel}
        hidden={active !== null && active !== id}>{panels[id]}</div>)}
    </div>
  </div>;
}
