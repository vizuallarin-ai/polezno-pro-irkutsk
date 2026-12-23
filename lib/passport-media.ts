import { normalizePublicHttpsUrl } from "@/lib/contact-display";

export type PassportMedia = {
  outlet: string;
  title?: string | null;
  description?: string | null;
  publishedAt?: string | null;
  type: "article" | "video";
  url?: string | null;
  status: "draft" | "published";
  image?: { url?: string | null; alt?: string | null; visibility?: string } | number | null;
};

export function publishedPassportMedia(enabled: boolean, items: PassportMedia[]) {
  if (!enabled) return [];
  return items.filter(item => item.status === "published" && item.outlet?.trim() &&
    item.title?.trim() && normalizePublicHttpsUrl(item.url)).map(item => ({
      ...item,
      url: normalizePublicHttpsUrl(item.url)!,
      image: typeof item.image === "object" && item.image?.visibility === "public" ? item.image : null,
    }));
}