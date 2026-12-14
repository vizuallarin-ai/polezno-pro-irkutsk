export const HOME_CTA_ITEMS = [
  { key: "excursion", label: "Пойти на экскурсию", href: "/map?filter=guided", sourceBlock: "home-hero" },
  { key: "event", label: "Посетить мероприятие", href: "/events", sourceBlock: "home-hero" },
  { key: "program", label: "Составить индивидуальную программу", href: "/contact?intent=walk&sourceBlock=home-hero#lead-form", sourceBlock: "home-hero" },
  { key: "training", label: "Пройти обучение", href: "/business?taskType=training&sourceBlock=home-hero", sourceBlock: "home-hero" },
  { key: "more", label: "А что ещё есть?", href: "/#scenarios", sourceBlock: "home-hero" },
] as const;

export function getHomeCtas(sourceBlock: "home-hero" | "home-final") {
  return HOME_CTA_ITEMS.map((item) => ({
    ...item,
    href: item.href.replace("sourceBlock=home-hero", `sourceBlock=${sourceBlock}`),
    variant: item.key === "excursion" ? "primary" as const : "secondary" as const,
  }));
}
