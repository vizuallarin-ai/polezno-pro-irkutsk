import type { NavItem } from "@/types/navigation";

export type MoreNavigationGroup = {
  id: "explore" | "opportunities" | "keepsakes";
  label: string;
  items: NavItem[];
};

export type NavigationGroupId = MoreNavigationGroup["id"];

const GROUPS: Array<{ id: NavigationGroupId; label: string; destinations: string[] }> = [
  { id: "explore", label: "Исследовать", destinations: ["articles", "photos", "places", "guides", "about"] },
  { id: "opportunities", label: "Возможности", destinations: ["business", "local", "guest", "club", "contact"] },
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
export function buildTopNavigationEntries(items: NavItem[]): TopNavigationEntry[] {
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
export function groupMoreNavigationItems(items: NavItem[]): MoreNavigationPresentation {
  const baikal = items.find((item) => item.id === "baikal" && item.placement !== "main");
  const groups = GROUPS.map(({ id, label }) => ({
    id,
    label,
    items: items.filter((item) => item.id !== "baikal" && navigationGroupFor(item) === id && item.placement !== "main"),
  }));
  const classifiedIds = new Set(GROUPS.flatMap((group) => group.destinations));
  const unclassified = items.filter((item) => item.placement !== "main" && !classifiedIds.has(item.id) && item.id !== "baikal");
  const opportunities = groups.find((group) => group.id === "opportunities");
  if (opportunities) opportunities.items.push(...unclassified);

  return {
    groups: groups.filter((group) => group.items.length > 0),
    baikal,
  };
}
