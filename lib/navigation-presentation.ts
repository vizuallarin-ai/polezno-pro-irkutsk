import type { NavItem } from "@/types/navigation";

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

export type TopNavigationEntry =
  | { kind: "link"; link: NavItem }
  | { kind: "group"; group: MoreNavigationGroup };

/** Fixed product-level order; link labels, URLs, visibility and group contents remain CMS-backed. */
export function buildTopNavigationEntries(input: NavItem[]): TopNavigationEntry[] {
  const items = uniqueNavigationLinks(input);
  const directIds = ["passport", "excursions", "events"];
  const entries: TopNavigationEntry[] = directIds.flatMap((id) => {
    const link = items.find((item) => item.id === id && item.placement === "main");
    return link ? [{ kind: "link" as const, link }] : [];
  });
  const grouped = groupMoreNavigationItems(items.filter((item) => item.placement !== "main"));
  entries.push(...grouped.groups.map((group) => ({ kind: "group" as const, group })));
  const baikal = items.find((item) => item.id === "baikal" && item.placement === "main");
  if (baikal) entries.push({ kind: "link", link: baikal });
  return entries;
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
