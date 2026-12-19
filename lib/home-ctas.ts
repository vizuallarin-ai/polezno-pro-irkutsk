export const HOME_CTA_ITEMS = [
  { key: "excursion", label: "Пойти на экскурсию", href: "/map?filter=guided", sourceBlock: "home-hero" },
  { key: "event", label: "Посетить мероприятие", href: "/events", sourceBlock: "home-hero" },
  { key: "program", label: "Составить индивидуальную программу", href: "/contact?intent=walk&sourceBlock=home-hero#lead-form", sourceBlock: "home-hero" },
  { key: "training", label: "Пройти обучение", href: "/business?taskType=staff_training&sourceBlock=home-hero#business-form", sourceBlock: "home-hero" },
  { key: "more", label: "А что ещё есть?", href: "/#scenarios", sourceBlock: "home-hero" },
] as const;

export type HomeCtaKey = (typeof HOME_CTA_ITEMS)[number]["key"];

export type HomeCtaOverrides = Partial<
  Record<HomeCtaKey, { label?: string; order?: number; visible?: boolean }>
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

/** Accept only presentation fields for known CTA keys. */
export function resolveHomeCtaOverrides(value: unknown): HomeCtaOverrides {
  if (!isRecord(value)) return {};
  const result: HomeCtaOverrides = {};
  for (const item of HOME_CTA_ITEMS) {
    const raw = value[item.key];
    if (!isRecord(raw)) continue;
    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    const order = typeof raw.order === "number" && Number.isFinite(raw.order)
      ? raw.order
      : undefined;
    result[item.key] = {
      ...(label.length > 0 && label.length <= 80 ? { label } : {}),
      ...(order === undefined ? {} : { order }),
      ...(typeof raw.visible === "boolean" ? { visible: raw.visible } : {}),
    };
  }
  return result;
}

const REQUIRED_HOME_CTA_KEYS = new Set<HomeCtaKey>(["excursion", "program"]);

/**
 * CMS may change only presentation metadata. Destination, source block, and
 * analytics intent remain defined here so changing a label cannot change CRM.
 */
export function getHomeCtas(
  sourceBlock: "home-hero" | "home-final",
  overrides: HomeCtaOverrides = {},
) {
  return HOME_CTA_ITEMS
    .map((item, index) => {
      const override = overrides[item.key];
      return {
        ...item,
        label: override?.label?.trim() || item.label,
        href: item.href.replace("sourceBlock=home-hero", `sourceBlock=${sourceBlock}`),
        sourceBlock,
        order: Number.isFinite(override?.order) ? Number(override?.order) : index,
        visible:
          REQUIRED_HOME_CTA_KEYS.has(item.key) || override?.visible !== false,
        variant: item.key === "excursion" ? "primary" as const : "secondary" as const,
      };
    })
    .filter((item) => item.visible)
    .sort((a, b) =>
      a.order - b.order ||
      HOME_CTA_ITEMS.findIndex((item) => item.key === a.key) -
        HOME_CTA_ITEMS.findIndex((item) => item.key === b.key),
    );
}
