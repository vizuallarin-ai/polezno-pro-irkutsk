import type { PassportPartner } from "../components/passport/passport-experience";

// Only the existing published projection is accepted; no raw Payload record is used.
export function partnerDetailHref(id: string): string | null {
  return /^[1-9]\d{0,15}$/.test(id) && Number.isSafeInteger(Number(id)) ? `/passport/partners/${id}` : null;
}
export function selectPublishedPartner(partners: readonly PassportPartner[], id: string): PassportPartner | null {
  if (!partnerDetailHref(id)) return null;
  const matches = partners.filter(partner => partner.id === id && partner.status === "published" && !partner.demo);
  return matches.length === 1 ? matches[0] : null;
}
// Extract only explicit short title lines preceding the conditions heading.
// Unstructured future content remains available in full on the detail page.
export function shortStampTitles(value: string): string[] {
  const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const boundary = lines.findIndex(line => /^Условия\s+получения\s+печат(?:и|ей)(?:\s|[.:,]|$)/iu.test(line));
  if (boundary < 1 || boundary > 4) return [];
  const labels = lines.slice(0, boundary);
  return labels.every(line => line.length <= 100) ? labels : [];
}
