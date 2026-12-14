import type { NavItem } from "@/types/navigation";
import { BOOSTY_URL } from "@/lib/site-links";
import { CTA } from "@/lib/cta-constants";

/**
 * Primary destinations — tasks, not every section.
 * Contacts live in «Связаться» dropdown (not a peer primary link).
 */
export const PRIMARY_NAV_LINKS: NavItem[] = [
  { href: "/passport", label: "Паспорт путешественника" },
  { href: "/about", label: "О проекте" },
  { href: "/map?filter=guided", label: "Экскурсии" },
  { href: "/events", label: "Мероприятия" },
];

export const MORE_NAV_LINKS: NavItem[] = [
  { href: CTA.b2bNav.href, label: "Для бизнеса" },
  { href: "/#scenario-local", label: "Для иркутян" },
  { href: "/#scenario-guest", label: "Для гостей города" },
  { href: "/explore#places", label: "Достопримечательности" },
  { href: "/explore", label: "Статьи" },
  { href: BOOSTY_URL, label: "Клуб отчаянных краеведов" },
  { href: "/#baikal", label: "Байкал из Иркутска" },
  { href: "/explore/photos", label: "Фото Иркутска" },
  { href: "/ar-postcards", label: "AR-открытки" },
  { href: "/about/guides", label: "Гайды" },
  { href: "/souvenirs", label: "Иркутский мерч и сувениры" },
];

/** @deprecated Use PRIMARY_NAV_LINKS — kept for CMS fallback compatibility */
export const DEFAULT_NAV_LINKS = PRIMARY_NAV_LINKS;

/** Header primary CTA — B2C discovery browse */
export const DEFAULT_CTA = {
  label: CTA.discovery.label,
  href: CTA.discovery.href,
};
