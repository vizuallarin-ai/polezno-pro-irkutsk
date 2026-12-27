import type { NavItem } from "@/types/navigation";
import { BOOSTY_URL } from "@/lib/site-links";
import { CTA } from "@/lib/cta-constants";

/**
 * Stable destination allowlist. CMS may rename, reorder, move, or hide only
 * optional entries; internal destinations and required entries stay in code.
 */
export const NAVIGATION_ITEMS = [
  { id: "passport", href: "/passport", label: "Паспорт", placement: "main", required: true },
  { id: "excursions", href: "/map?filter=all", label: "Экскурсии", placement: "main", required: true },
  { id: "events", href: "/events", label: "Мероприятия", placement: "main", required: true },
  { id: "articles", href: "/explore", label: "Статьи", placement: "explore", required: false },
  { id: "places", href: "/places", label: "Достопримечательности", placement: "explore", required: false },
  { id: "photos", href: "/explore/photos", label: "Фото Иркутска", placement: "explore", required: false },
  { id: "guides", href: "/about/guides", label: "Гайды", placement: "explore", required: false },
  { id: "about", href: "/about", label: "О проекте", placement: "explore", required: true },
  { id: "press", href: "/press", label: "СМИ о нас", placement: "opportunities", required: false },
  { id: "business", href: CTA.b2bNav.href, label: "Для бизнеса", placement: "opportunities", required: false },
  { id: "local", href: "/discover/local", label: "Для иркутян", placement: "opportunities", required: false },
  { id: "guest", href: "/discover/guest", label: "Для гостей города", placement: "opportunities", required: false },
  { id: "club", href: BOOSTY_URL, label: "Клуб отчаянных краеведов", placement: "opportunities", required: false, external: true },
  { id: "contact", href: "/contact", label: "Контакты", placement: "opportunities", required: true },
  { id: "souvenirs", href: "/souvenirs", label: "Иркутский мерч и сувениры", placement: "keepsakes", required: false },
  { id: "ar-postcards", href: "/ar-postcards", label: "AR-открытки", placement: "keepsakes", required: false },
  { id: "baikal", href: "/contact?intent=baikal&sourceBlock=baikal#lead-form", label: "Байкал", placement: "main", required: true },
] as const satisfies readonly (NavItem & { required: boolean })[];

export type NavDestinationId = (typeof NAVIGATION_ITEMS)[number]["id"];

function isExternalItem(item: (typeof NAVIGATION_ITEMS)[number]): boolean {
  return "external" in item && item.external === true;
}

export function isAllowedNavigationExternalUrl(
  itemId: string,
  value: unknown,
): boolean {
  if (typeof value !== "string" || !value.trim()) return true;
  const item = NAVIGATION_ITEMS.find((candidate) => candidate.id === itemId);
  if (!item || !isExternalItem(item)) return false;
  try {
    const candidate = new URL(value.trim());
    const approved = new URL(item.href);
    return candidate.protocol === "https:" &&
      candidate.origin === approved.origin &&
      !candidate.username &&
      !candidate.password;
  } catch {
    return false;
  }
}

/** Prepare a read-only owner-editor view without persisting or discarding legacy rows. */
export function resolveNavigationEditorRows(value: unknown): Array<Record<string, unknown>> {
  const source = Array.isArray(value) ? value : [];
  const rows = source.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return {};
    const row = entry as Record<string, unknown>;
    const definition = NAVIGATION_ITEMS.find((item) =>
      item.id === row.itemId || (typeof row.href === "string" && (item.href === row.href || (item.id === "baikal" && row.href === "/#baikal") || (item.id === "places" && (row.href === "/#home-places" || row.href === "/discover/guest#places")))),
    );
    if (!definition) return { ...row };
    return {
      ...row,
      itemId: definition.id,
      placement: definition.placement === "main"
        ? "main"
        : row.placement === "explore" || row.placement === "opportunities" || row.placement === "keepsakes"
        ? row.placement
        : row.placement === "main" || row.placement === "more"
          ? definition.placement
          : definition.placement,
      visible: typeof row.visible === "boolean" ? row.visible : true,
      ...(isExternalItem(definition)
        ? { externalUrl: row.externalUrl || definition.href }
        : {}),
    };
  });
  const existingIds = new Set(
    rows.flatMap((entry) => {
      const id = entry.itemId;
      return typeof id === "string" &&
        NAVIGATION_ITEMS.some((item) => item.id === id)
        ? [id]
        : [];
    }),
  );
  const defaults = NAVIGATION_ITEMS
    .filter((item) => !existingIds.has(item.id))
    .map((item) => ({
      itemId: item.id,
      placement: item.placement,
      label: "",
      visible: true,
      ...(isExternalItem(item) ? { externalUrl: item.href } : {}),
    }));

  return [...rows, ...defaults];
}

export const ALL_NAV_LINKS: NavItem[] = NAVIGATION_ITEMS
  .map((item) => ({
    id: item.id,
    href: item.href,
    label: item.label,
    placement: item.placement,
    external: isExternalItem(item),
  }));

export const PRIMARY_NAV_LINKS: NavItem[] = ALL_NAV_LINKS
  .filter((item) => item.placement === "main");

export const MORE_NAV_LINKS: NavItem[] = ALL_NAV_LINKS
  .filter((item) => item.placement !== "main");

/** @deprecated Use PRIMARY_NAV_LINKS — kept for CMS fallback compatibility */
export const DEFAULT_NAV_LINKS = PRIMARY_NAV_LINKS;

/** Header primary CTA — B2C discovery browse */
export const DEFAULT_CTA = {
  label: CTA.discovery.label,
  href: CTA.discovery.href,
};
