import type { NavItem } from "@/types/navigation";
import { CITY_STORIES_PATH, CITY_STORIES_TITLE } from "./city-stories";

/** Keep the query and hash: distinct filters and anchors can be meaningful destinations. */
export function navigationDestinationKey(href: string): string {
  try {
    const url = new URL(href.trim(), "https://irkportal.invalid");
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/u, "") : "/";
    // The local guest list has no query or tab variants.
    if (url.origin === "https://irkportal.invalid" && path === "/my") return "/my";
    url.searchParams.sort();
    return `${url.origin}${path}${url.search}${url.hash}`;
  } catch {
    return href.trim();
  }
}

export function uniqueNavigationLinks(items: NavItem[]): NavItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = navigationDestinationKey(item.href);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export type MoreNavigationGroup = {
  id: "explore" | "opportunities" | "keepsakes";
  label: string;
  items: NavItem[];
};

export type NavigationGroupId = MoreNavigationGroup["id"];

const GROUPS: Array<{ id: NavigationGroupId; label: string; destinations: string[] }> = [
  { id: "explore", label: "Исследовать", destinations: ["articles", "photos", "places", "guides", "about"] },
  { id: "opportunities", label: "Возможности", destinations: ["press", "business", "local", "guest", "club", "contact"] },
  { id: "keepsakes", label: "На память", destinations: ["souvenirs", "ar-postcards"] },
];

export function navigationGroupFor(item: NavItem): NavigationGroupId | undefined {
  if (item.placement === "explore" || item.placement === "opportunities" || item.placement === "keepsakes") {
    return item.placement;
  }
  return GROUPS.find((group) => group.destinations.includes(item.id))?.id;
}

export type MoreNavigationPresentation = {
  groups: MoreNavigationGroup[];
  baikal?: NavItem;
};

export type CompactNavigationGroupId = "passport" | "irkutsk" | "keepsakes";
export type CompactNavigationSection = { id: string; label?: string; items: NavItem[] };
export type CompactNavigationGroup = {
  id: CompactNavigationGroupId;
  label: string;
  sections: CompactNavigationSection[];
};
export type TopNavigationEntry =
  | { kind: "link"; link: NavItem }
  | { kind: "group"; group: CompactNavigationGroup };

export const MY_IRKUTSK_LINK: NavItem = { id: "guest-saved", href: "/my", label: "Мой Иркутск" };

/** §33.6: fixed product navigation over the existing authorized CMS destination
 * read model. We never create a new catalog or overwrite stored CMS rows/URLs.
 * Optional hidden CMS destinations stay hidden. Existing placement values remain
 * a legacy data contract; compact group membership is code-owned. */
export function buildTopNavigationEntries(input: NavItem[]): TopNavigationEntry[] {
  const items = uniqueNavigationLinks(input);
  const byId = new Map(items.map(item => [item.id, item]));
  const select = (id: string, label: string): NavItem[] => {
    const item = byId.get(id);
    return item ? [{ ...item, label }] : [];
  };
  const fullCatalog = byId.get("excursions");
  const catalogLinks: NavItem[] = fullCatalog?.href === "/map?filter=all" ? [
    { ...fullCatalog, id: "guided-excursions", href: "/map?filter=guided", label: "Экскурсии с гидом" },
  ] : [];
  const independentRoutes: NavItem[] = fullCatalog?.href === "/map?filter=all" ? [
    { ...fullCatalog, id: "self-guided-routes", href: "/map?filter=self-guided", label: "Готовые маршруты" },
  ] : [];
  const passportItem = byId.get("passport");
  const passport: CompactNavigationGroup = {
    id: "passport",
    label: "Паспорт",
    sections: [{ id: "passport-items", items: passportItem?.href === "/passport" ? [
      { ...passportItem, label: "О паспорте" },
      { ...passportItem, id: "passport-partners", href: "/passport#partners", label: "Где поставить печать" },
    ] : [] }],
  };
  const irkutsk: CompactNavigationGroup = {
    id: "irkutsk",
    label: "Иркутск",
    sections: [
      { id: "go", label: "Куда пойти", items: [...catalogLinks, ...select("events", "Мероприятия")] },
      { id: "explore", label: "Самостоятельно", items: [...independentRoutes, ...select("places","Достопримечательности").map(link=>({...link,href:"/places"})), ...select("articles",CITY_STORIES_TITLE).map(link=>({...link,href:CITY_STORIES_PATH})), ...select("photos","Фотоархив")] },
      { id: "for-you", label: "Жителям и гостям", items: [...select("local","Для иркутян"), ...select("guest","Для гостей города"), ...select("club","Клуб отчаянных краеведов")] },
    ].filter(section => section.items.length > 0),
  };
  const keepsakes: CompactNavigationGroup = {
    id: "keepsakes",
    label: "На память",
    sections: [{ id: "keepsakes-items", items: [...select("souvenirs","Иркутский мерч и сувениры"), ...select("ar-postcards","AR-открытки")] }],
  };
  return [
    ...(passport.sections[0].items.length ? [{kind:"group" as const,group:passport}] : []),
    ...(irkutsk.sections.length ? [{kind:"group" as const,group:irkutsk}] : []),
    ...select("baikal","Байкал").map(link=>({kind:"link" as const,link})),
    ...(keepsakes.sections[0].items.length ? [{kind:"group" as const,group:keepsakes}] : []),
  ];
}

/** Distinct filter/intent destinations must not all claim the same current page. */
export function isCompactNavLinkActive(link: NavItem, pathname: string, filter: string | null, intent: string | null): boolean {
  if (link.external || /^https?:\/\//i.test(link.href)) return false;
  const url = new URL(link.href,"https://irkportal.invalid");
  if (url.pathname === "/map") return pathname === "/map" && (filter || "all") === (url.searchParams.get("filter") || "all");
  if (url.pathname === "/contact") return pathname === "/contact" && (link.id === "baikal" ? intent === "baikal" : intent !== "baikal");
  if (link.id === "passport-partners") return pathname.startsWith("/passport/partners/");
  if (link.id === "passport") return pathname === "/passport";
  if (url.hash) return false;
  if (link.id === "articles" && url.pathname === CITY_STORIES_PATH) {
    return pathname === CITY_STORIES_PATH || (pathname.startsWith("/explore/") &&
      pathname !== "/explore/photos" && !pathname.startsWith("/explore/photos/"));
  }
  if (url.pathname === "/explore" && (pathname === "/explore/photos" || pathname.startsWith("/explore/photos/"))) return false;
  return url.pathname !== "/" && (pathname === url.pathname || pathname.startsWith(url.pathname+"/"));
}
/**
 * Adds visual grouping to the existing Navigation CMS contract. Labels and
 * destinations always come from the supplied CMS-backed NavItems; this map
 * only classifies their stable destination IDs.
 */
export function groupMoreNavigationItems(input: NavItem[]): MoreNavigationPresentation {
  const items = uniqueNavigationLinks(input);
  const baikal = items.find((item) => item.id === "baikal" && item.placement !== "main");
  const groups = GROUPS.map(({ id, label }) => ({
    id,
    label,
    items: items.filter((item) => item.id !== "baikal" && navigationGroupFor(item) === id && item.placement !== "main"),
  }));
  const unclassified = items.filter((item) => item.placement !== "main" && !navigationGroupFor(item) && item.id !== "baikal");
  const opportunities = groups.find((group) => group.id === "opportunities");
  if (opportunities) opportunities.items.push(...unclassified);

  return {
    groups: groups.filter((group) => group.items.length > 0),
    baikal,
  };
}
