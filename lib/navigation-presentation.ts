import type { NavItem } from "@/types/navigation";

export type MoreNavigationGroup = {
  id: "explore" | "opportunities" | "keepsakes";
  label: string;
  items: NavItem[];
};

export type MoreNavigationPresentation = {
  groups: MoreNavigationGroup[];
  baikal?: NavItem;
};

/**
 * Adds visual grouping to the existing Navigation CMS contract. Labels and
 * destinations always come from the supplied CMS-backed NavItems; this map
 * only classifies their stable destination IDs.
 */
export function groupMoreNavigationItems(items: NavItem[]): MoreNavigationPresentation {
  const definitions = [
    { id: "explore" as const, label: "Исследовать", destinations: ["articles", "photos", "places", "guides"] },
    { id: "opportunities" as const, label: "Возможности", destinations: ["business", "local", "guest", "club"] },
    { id: "keepsakes" as const, label: "На память", destinations: ["souvenirs", "ar-postcards"] },
  ];
  const baikal = items.find((item) => item.id === "baikal");
  const groups = definitions.map(({ id, label, destinations }) => ({
    id,
    label,
    items: items.filter((item) => item.id !== "baikal" && destinations.includes(item.id)),
  }));
  const classifiedIds = new Set([...definitions.flatMap((group) => group.destinations), "baikal"]);
  const unclassified = items.filter((item) => !classifiedIds.has(item.id));
  const opportunities = groups.find((group) => group.id === "opportunities");
  if (opportunities) opportunities.items.push(...unclassified);

  return {
    groups: groups.filter((group) => group.items.length > 0),
    baikal,
  };
}
