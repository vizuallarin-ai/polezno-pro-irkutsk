import { normalizePublicHttpsUrl } from "@/lib/contact-display";

type Image = { url?: string | null; alt?: string | null; visibility?: string; width?: number | null; height?: number | null };
export const PRESS_TOPICS = ["passport","project","excursions","events","other"] as const;
export type PassportMedia = {
  outlet: string; title?: string | null; description?: string | null;
  publishedAt?: string | null; type: "article" | "video"; url?: string | null;
  status: "draft" | "published"; topic?: string | null;
  image?: Image | number | null; sourceMark?: Image | number | null;
};
const safeImage = (value: PassportMedia["image"]) =>
  typeof value === "object" && value?.visibility === "public" && typeof value.url === "string" && value.url
    ? { url: value.url, alt: value.alt ?? "", visibility: "public", width: typeof value.width === "number" && value.width > 0 ? value.width : null, height: typeof value.height === "number" && value.height > 0 ? value.height : null } : null;

/** Legacy rows remain general press until their subject is explicitly verified. */
export function publishedPassportMedia(enabled: boolean, items: PassportMedia[]) {
  if (!enabled) return [];
  return items.filter(item => item.status === "published" && item.outlet?.trim() &&
    item.title?.trim() && normalizePublicHttpsUrl(item.url)).map(item => ({
      outlet: item.outlet, title: item.title, description: item.description, publishedAt: item.publishedAt,
      type: item.type, status: item.status, topic: PRESS_TOPICS.includes(item.topic as typeof PRESS_TOPICS[number]) ? item.topic : null,
      url: normalizePublicHttpsUrl(item.url)!,
      image: safeImage(item.image), sourceMark: safeImage(item.sourceMark),
    }));
}
export const passportPress = <T extends PassportMedia>(items: T[]) => items.filter(item => item.topic === "passport");
export const latestPress = <T extends PassportMedia>(items: T[], limit = 3) => [...items].sort((a,b) =>
  (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0)).slice(0,limit);

/** Native day-only date values can be stored at previous-day UTC midnight offset. */
export function pressPublicationDate(value?: string|null): string | null {
  if(!value||!Number.isFinite(Date.parse(value)))return null;
  return new Date(value).toLocaleDateString("ru-RU",{timeZone:"Asia/Irkutsk",day:"numeric",month:"long",year:"numeric"});
}

/** Wide supplied wordmarks need a horizontal contain frame; unknown and emblem sizes stay square. */
export function isWidePressSourceMark(mark: PassportMedia["sourceMark"]) {
  return Boolean(typeof mark === "object" && mark && typeof mark.width === "number" &&
    typeof mark.height === "number" && Number.isFinite(mark.width) && Number.isFinite(mark.height) &&
    mark.width > 0 && mark.height > 0 && mark.width / mark.height >= 1.3);
}