import type { PassportPartner } from "@/components/passport/passport-experience";

import { passportPartnerPresentation } from "./passport-partner-presentation";

type Row = Record<string, unknown>;
const record = (value: unknown): Row | null => value && typeof value === "object" ? value as Row : null;
const text = (value: unknown): string => typeof value === "string" ? value : "";
const mediaUrl = (value: unknown): string => {
  const media = record(value);
  return media?.visibility === "public" ? text(media.url) : "";
};

/** Whitelist public fields; never project an unpublished partner. */
export function projectPublishedPartner(value: unknown, categories: ReadonlyMap<string, string>): PassportPartner | null {
  const partner = record(value);
  if (!partner || partner.status !== "published" || !text(partner.name).trim() || partner.id == null) return null;
  const categoryId = String(record(partner.category)?.id ?? partner.category ?? "");
  return {
    id: String(partner.id), name: text(partner.name), status: "published",
    categoryId: categories.has(categoryId) ? categoryId : "",
    categoryName: categories.get(categoryId) || "",
    description: text(partner.description), address: text(partner.address),
    adult: partner.adult === true, child: partner.child === true,
    stampConditions: text(partner.stampConditions), benefits: text(partner.benefits), benefitConditions: text(partner.benefitConditions),
    url: text(partner.url), logo: mediaUrl(partner.logo), stampImage: mediaUrl(partner.stampImage),
    stampLocation: text(partner.stampLocation), openingHours: text(partner.openingHours),
    latitude: typeof partner.latitude === "number" ? partner.latitude : undefined,
    longitude: typeof partner.longitude === "number" ? partner.longitude : undefined,
  };
}

export function publishedPartnerStamp(value: unknown) {
  const partner = projectPublishedPartner(value, new Map());
  return partner && partner.stampConditions.trim() ? { id: partner.id, name: partner.name, stampConditions: partner.stampConditions } : null;
}

export function partnerCatalogFilter(partner: PassportPartner, version: "all" | "adult" | "child", category: string, query: string): boolean {
  const term = query.trim().toLocaleLowerCase("ru");
  const presentation=passportPartnerPresentation(partner);
  return (version === "all" || partner[version]) && (category === "all" || partner.categoryId === category) &&
    (!term || [partner.name, presentation.title, presentation.byline, partner.address, partner.description, partner.stampLocation, partner.stampConditions, partner.categoryName].join(" ").toLocaleLowerCase("ru").includes(term));
}
