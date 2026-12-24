import type { SiteContacts } from "@/lib/site-settings";
import { contactsForDisplay } from "@/lib/contact-display";

export const SOCIAL_MARKS = {
  telegram: { label: "Канал Telegram", asset: "/brands/telegram-plane.svg" },
  max: { label: "Канал MAX", asset: "/brands/max-white.svg" },
  whatsapp: { label: "Написать в WhatsApp", asset: "/brands/whatsapp-white.svg" },
  instagram: { label: "Instagram*", asset: "/brands/instagram-white.svg" },
} as const;
export type SocialBrand = keyof typeof SOCIAL_MARKS;
export type SocialContactLink = { brand: SocialBrand; href: string; label: string };

export function socialContactLinks(raw: SiteContacts, includeInstagram = false) {
  const contact = contactsForDisplay(raw);
  const links = (brands: SocialBrand[]) => brands.flatMap((brand): SocialContactLink[] => {
    const href = contact[brand];
    return href ? [{ brand, href, label: SOCIAL_MARKS[brand].label }] : [];
  });
  return {
    direct: links(["whatsapp"]),
    channels: links(includeInstagram ? ["telegram", "max", "instagram"] : ["telegram", "max"]),
  };
}
