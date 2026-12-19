import type { SiteContacts } from "@/lib/site-settings";

const PLACEHOLDER_PHONE_PATTERN = /000-00-00|0000000/i;

/** Не показывать технический телефон-заглушку из дефолтов. */
export function isDisplayablePhone(phone?: string | null): phone is string {
  if (!phone?.trim()) return false;
  return !PLACEHOLDER_PHONE_PATTERN.test(phone);
}

export function normalizePublicHttpsUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
      return undefined;
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

export function validatePublicHttpsUrl(value: unknown): true | string {
  if (value == null || value === "") return true;
  return normalizePublicHttpsUrl(value)
    ? true
    : "Укажите безопасную HTTPS-ссылку без логина и пароля.";
}

export function normalizePublicEmail(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const email = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) ? email : undefined;
}

export function contactsForDisplay(contact: SiteContacts): SiteContacts {
  return {
    ...contact,
    phone: isDisplayablePhone(contact.phone) ? contact.phone : undefined,
    email: normalizePublicEmail(contact.email),
    telegram: normalizePublicHttpsUrl(contact.telegram),
    max: normalizePublicHttpsUrl(contact.max),
    whatsapp: normalizePublicHttpsUrl(contact.whatsapp),
    vk: normalizePublicHttpsUrl(contact.vk),
    boosty: normalizePublicHttpsUrl(contact.boosty),
    youtube: normalizePublicHttpsUrl(contact.youtube),
    instagram: normalizePublicHttpsUrl(contact.instagram),
  };
}

export function primaryContactLinks(raw: SiteContacts) {
  const { phone, telegram, max, whatsapp } = contactsForDisplay(raw);
  const items: {
    href: string;
    label: string;
    event: "contact_click" | "messenger_click";
    external: boolean;
  }[] = [];
  if (phone) {
    items.push({ href: `tel:${phone.replace(/[^+0-9]/g, "")}`, label: phone, event: "contact_click", external: false });
  }
  for (const [href, label] of [
    [telegram, "Канал Telegram"],
    [max, "Канал MAX"],
    [whatsapp, "Написать в WhatsApp"],
  ] as const) {
    if (href) items.push({ href, label, event: "messenger_click", external: true });
  }
  return items;
}
