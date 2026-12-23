/** Only published, coarse campaign labels. Never retain free-text search terms,
 * advertising IDs, visitor IDs, arbitrary names, raw URLs, or unknown fields. */
const labels = {
  utmSource: ["vk", "telegram", "yandex", "direct", "maps", "partner", "newsletter", "offline"],
  utmMedium: ["social", "cpc", "organic", "referral", "email", "qr", "print"],
  utmCampaign: ["city-guide", "winter-walks", "excursions", "passport", "business", "summer", "winter"],
  utmContent: ["post", "story", "video", "map", "poster", "card", "link"],
} as const;
type Key = keyof typeof labels;
export type Campaign = Partial<Record<Key, string>>;
const keys = Object.keys(labels) as Key[];
export function allowedCampaign(input: Record<string, unknown>): Campaign {
  const clean: Campaign = {};
  for (const key of keys) {
    const value = input[key];
    if (typeof value === "string" && (labels[key] as readonly string[]).includes(value)) clean[key] = value;
  }
  return clean;
}
export function fromCampaignUrl(href: string): Campaign | null {
  try {
    const params = new URL(href).searchParams;
    if (![...params.keys()].some(k => k.startsWith("utm_"))) return null;
    const raw: Record<string, unknown> = {};
    for (const key of keys) {
      const field = "utm_" + key.slice(3).toLowerCase();
      if (params.getAll(field).length === 1) raw[key] = params.get(field);
    }
    return allowedCampaign(raw);
  } catch { return null; }
}
export function acceptedCampaign(body: Record<string, unknown>): Campaign {
  return body.campaignConsent === true ? allowedCampaign(body) : {};
}
export function trackingUrl(input: unknown, originOnly = false): string | undefined {
  if (typeof input !== "string" || !input || input.length > 3000) return;
  try {
    const u = new URL(input);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) return;
    return originOnly ? u.origin : u.origin + u.pathname;
  } catch { return; }
}
const KEY = "irkportal-campaign-v1";
export const CAMPAIGN_CHANGE = "irkportal:campaign-change";
export function campaignForVisit(store: Pick<Storage, "getItem" | "setItem" | "removeItem">, consent: boolean, href?: string, now = Date.now()): Campaign {
  try {
    if (!consent) { store.removeItem(KEY); return {}; }
    const incoming = href ? fromCampaignUrl(href) : null;
    if (incoming !== null) {
      if (!Object.keys(incoming).length) { store.removeItem(KEY); return {}; }
      store.setItem(KEY, JSON.stringify({ at: now, labels: incoming }));
      return incoming;
    }
    const saved = JSON.parse(store.getItem(KEY) || "null");
    if (saved && Number.isFinite(saved.at) && saved.at <= now && now - saved.at < 30 * 60000 && saved.labels && typeof saved.labels === "object") return allowedCampaign(saved.labels);
    store.removeItem(KEY);
  } catch { /* blocked storage or invalid item: omit source */ }
  return {};
}
