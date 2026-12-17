import { cache } from "react";
import type { NavItem } from "@/types/navigation";
import {
  NAVIGATION_ITEMS,
  ALL_NAV_LINKS,
  PRIMARY_NAV_LINKS,
  MORE_NAV_LINKS,
  DEFAULT_CTA,
  type NavDestinationId,
  isAllowedNavigationExternalUrl,
} from "@/lib/navigation-constants";
import { PUBLISHED_STATUS_WHERE } from "@/lib/cms-filters";

export { PRIMARY_NAV_LINKS, MORE_NAV_LINKS, DEFAULT_CTA };

type NavigationRecord = Record<string, unknown>;

function isRecord(value: unknown): value is NavigationRecord {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizedLabel(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const label = value.replace(/[\u0000-\u001f\u007f]/gu, "").trim();
  return label.length > 0 && label.length <= 80 ? label : fallback;
}

function safeExternalHref(value: unknown, fallback: string): string {
  return isAllowedNavigationExternalUrl(
    NAVIGATION_ITEMS.find((item) => item.href === fallback)?.id ?? "",
    value,
  ) && typeof value === "string" && value.trim()
    ? new URL(value.trim()).toString()
    : fallback;
}

/**
 * Resolve only stable, code-owned destinations. Legacy label/href rows are
 * ignored until the owner selects a supported destination in the admin UI.
 */
export function resolveNavigationItems(value: unknown): NavItem[] {
  const configured = Array.isArray(value) ? value : [];
  const definitions = new Map(
    NAVIGATION_ITEMS.map((item) => [item.id, item] as const),
  );
  const overrides = new Map<NavDestinationId, NavigationRecord>();

  for (const entry of configured) {
    if (!isRecord(entry) || typeof entry.itemId !== "string") continue;
    if (!definitions.has(entry.itemId as NavDestinationId)) continue;
    const id = entry.itemId as NavDestinationId;
    if (!overrides.has(id)) overrides.set(id, entry);
  }

  const configuredOrder = configured
    .filter(isRecord)
    .map((entry) => entry.itemId)
    .filter((id): id is NavDestinationId =>
      typeof id === "string" && definitions.has(id as NavDestinationId),
    );
  const orderedIds = [
    ...new Set(configuredOrder),
    ...NAVIGATION_ITEMS.map((item) => item.id).filter(
      (id) => !configuredOrder.includes(id),
    ),
  ];

  return orderedIds.flatMap((id) => {
    const definition = definitions.get(id);
    if (!definition) return [];
    const override = overrides.get(id);
    const required = definition.required;
    if (!required && override?.visible === false) return [];
    const placement = definition.placement === "main"
      ? "main"
      : override?.placement === "explore" || override?.placement === "opportunities" || override?.placement === "keepsakes"
        ? override.placement
        : definition.placement;
    const isExternal = "external" in definition && definition.external === true;
    const href = isExternal
      ? safeExternalHref(override?.externalUrl, definition.href)
      : definition.href;
    return [{
      id: definition.id,
      href,
      label: normalizedLabel(override?.label, definition.label),
      placement,
      external: isExternal,
    }];
  });
}

export function splitNavigationItems(items: NavItem[]): {
  primaryLinks: NavItem[];
  moreLinks: NavItem[];
  allLinks: NavItem[];
} {
  return {
    primaryLinks: items.filter((item) => item.placement === "main"),
    moreLinks: items.filter((item) => item.placement !== "main"),
    allLinks: items,
  };
}

export async function hasPublishedEvents(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const count = await payload.count({
      collection: "events",
      where: PUBLISHED_STATUS_WHERE,
    });
    return count.totalDocs > 0;
  } catch {
    return false;
  }
}

/**
 * Pre-launch / client-review: all secondary catalog modules stay visible
 * so stakeholders can walk every section. Empty catalogs use PrelaunchState.
 */
export async function getSecondaryCatalogFlags(): Promise<{
  showEvents: boolean;
  showPhotos: boolean;
  showAr: boolean;
  showSouvenirs: boolean;
  showGuides: boolean;
}> {
  return {
    showEvents: true,
    showPhotos: true,
    showAr: true,
    showSouvenirs: true,
    showGuides: true,
  };
}

export const getNavigation = cache(async (): Promise<{
  primaryLinks: NavItem[];
  moreLinks: NavItem[];
  allLinks: NavItem[];
  ctaLabel: string;
  ctaHref: string;
}> => {
  const moreLinks = MORE_NAV_LINKS;

  if (!process.env.DATABASE_URL) {
    return {
      primaryLinks: PRIMARY_NAV_LINKS,
      moreLinks,
      allLinks: ALL_NAV_LINKS,
      ctaLabel: DEFAULT_CTA.label,
      ctaHref: DEFAULT_CTA.href,
    };
  }

  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const nav = await payload.findGlobal({ slug: "navigation" });
    const items = splitNavigationItems(resolveNavigationItems(nav.mainNav));

    return {
      ...items,
      allLinks: resolveNavigationItems(nav.mainNav),
      ctaLabel: (nav.ctaLabel as string) || DEFAULT_CTA.label,
      ctaHref: (nav.ctaHref as string) || DEFAULT_CTA.href,
    };
  } catch {
    return {
      primaryLinks: PRIMARY_NAV_LINKS,
      moreLinks,
      allLinks: ALL_NAV_LINKS,
      ctaLabel: DEFAULT_CTA.label,
      ctaHref: DEFAULT_CTA.href,
    };
  }
});
