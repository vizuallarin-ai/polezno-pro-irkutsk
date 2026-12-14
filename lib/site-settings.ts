import { cache } from "react";
import { getPayloadClient } from "@/lib/payload";
import { BRAND, DEFAULT_SOCIAL_DISCLAIMER } from "@/lib/brand-constants";
import {
  DEFAULT_CONSENT_TEXT,
  DEFAULT_CONSENT_VERSION,
  DEFAULT_PRIVACY_POLICY_URL,
} from "@/lib/leads-constants";
import { BOOSTY_URL, TELEGRAM_URL } from "@/lib/site-links";
import { resolvePublicMainCta } from "@/lib/cta-constants";
import { isDisplayablePhone } from "@/lib/contact-display";
import { formatPublicTextFields } from "@/lib/typography/russian";

export type SiteContacts = {
  phone?: string;
  email?: string;
  telegram?: string;
  max?: string;
  whatsapp?: string;
  vk?: string;
  boosty?: string;
  youtube?: string;
  instagram?: string;
};

export type LeadSettings = {
  consentText: string;
  consentVersion: string;
  privacyPolicyUrl: string;
  primaryMessenger: "telegram" | "max" | "email";
  leadNotificationEnabled: boolean;
  leadNotificationEmail?: string;
  contactCtaLabel: string;
};

export type SiteSettingsData = {
  projectName: string;
  projectDescriptor: string;
  description: string;
  city: string;
  heroTitle: string;
  heroSubtitle: string;
  heroBadge: string;
  authorName: string;
  authorRole: string;
  authorShortText: string;
  authorPhotoUrl?: string;
  authorPhotoCredit?: string;
  mainCta: { label: string; href: string; description?: string };
  secondaryCta?: { label: string; href: string };
  contact: SiteContacts;
  leadSettings: LeadSettings;
  footerText: string;
  footerTagline: string;
  socialDisclaimerText: string;
  legacyProjectName: string;
  metaDescription: string;
  ogImageUrl?: string;
};

const DEFAULTS: SiteSettingsData = {
  projectName: BRAND.projectName,
  projectDescriptor: BRAND.projectDescriptor,
  description: BRAND.projectDescriptor,
  city: "Иркутск",
  heroTitle: BRAND.slogan,
  heroSubtitle: BRAND.heroSubtitle,
  heroBadge: BRAND.heroBadge,
  authorName: BRAND.authorName,
  authorRole: BRAND.authorRole,
  authorShortText: BRAND.authorShortText,
  mainCta: {
    label: "Смотреть маршруты",
    href: "/map",
    description: "Авторские прогулки: самостоятельно или с Алёной",
  },
  secondaryCta: { label: "Подобрать мне прогулку", href: "/contact" },
  contact: {
    telegram: TELEGRAM_URL,
    instagram: "https://instagram.com/polezno.irkutsk",
    boosty: BOOSTY_URL,
  },
  leadSettings: {
    consentText: DEFAULT_CONSENT_TEXT,
    consentVersion: DEFAULT_CONSENT_VERSION,
    privacyPolicyUrl: DEFAULT_PRIVACY_POLICY_URL,
    primaryMessenger: "telegram",
    leadNotificationEnabled: false,
    contactCtaLabel: "Связаться",
  },
  footerText:
    "Маршруты, экскурсии и материалы о городе - без туристических штампов.",
  footerTagline: "Авторский навигатор по Иркутску",
  socialDisclaimerText: DEFAULT_SOCIAL_DISCLAIMER,
  legacyProjectName: BRAND.legacyName,
  metaDescription: BRAND.projectDescriptor,
};

function mediaUrl(field: unknown): string | undefined {
  if (field && typeof field === "object" && "url" in field) {
    const url = (field as { url?: string }).url;
    return url ? String(url) : undefined;
  }
  return undefined;
}

function mediaId(field: unknown): string | number | undefined {
  if (typeof field === "string" || typeof field === "number") return field;
  if (field && typeof field === "object" && "id" in field) {
    const id = (field as { id?: unknown }).id;
    if (typeof id === "string" || typeof id === "number") return id;
  }
  return undefined;
}

export const getSiteSettings = cache(async (): Promise<SiteSettingsData> => {
  if (!process.env.DATABASE_URL) return formatPublicTextFields(DEFAULTS);

  try {
    const payload = await getPayloadClient();
    const raw = await payload.findGlobal({
      slug: "site-settings",
      depth: 1,
      // Needed for admin-only fields (e.g. leadNotificationEmail) on the server.
      overrideAccess: true,
    });

    const contactRaw = (raw.contact || {}) as Record<string, string | undefined>;
    const socialRaw = (raw.socialLinks || {}) as Record<string, string | undefined>;
    const leadRaw = (raw.leadSettings || {}) as Record<string, string | boolean | undefined>;
    const mainCtaRaw = (raw.mainCta || {}) as Record<string, string | undefined>;
    const secondaryCtaRaw = (raw.secondaryCta || {}) as Record<
      string,
      string | undefined
    >;
    const publicContactEmail = process.env.PUBLIC_CONTACT_EMAIL?.trim() || undefined;
    const notificationEmail = process.env.EMAIL_TO?.trim() || undefined;

    const authorName = String(
      raw.authorName || raw.founderName || DEFAULTS.authorName
    );
    const authorMediaId = mediaId(raw.authorPhoto) ?? mediaId(raw.founderPhoto);
    const authorPhotoCredit = authorMediaId
      ? (
          await payload.find({
            collection: "photos",
            where: {
              and: [
                { image: { equals: authorMediaId } },
                { status: { equals: "published" } },
              ],
            },
            depth: 0,
            limit: 1,
            overrideAccess: true,
          })
        ).docs[0]?.authorName || undefined
      : undefined;

    return formatPublicTextFields({
      projectName: String(raw.projectName || DEFAULTS.projectName),
      projectDescriptor: String(
        raw.projectDescriptor || DEFAULTS.projectDescriptor
      ),
      description: String(raw.description || DEFAULTS.description),
      city: String(raw.city || DEFAULTS.city),
      heroTitle: String(raw.heroTitle || DEFAULTS.heroTitle),
      heroSubtitle: String(raw.heroSubtitle || DEFAULTS.heroSubtitle),
      heroBadge: String(raw.heroBadge || DEFAULTS.heroBadge),
      authorName,
      authorRole: String(raw.authorRole || DEFAULTS.authorRole),
      authorShortText: String(raw.authorShortText || DEFAULTS.authorShortText),
      authorPhotoUrl:
        mediaUrl(raw.authorPhoto) || mediaUrl(raw.founderPhoto),
      authorPhotoCredit,
      mainCta: resolvePublicMainCta({
        label: mainCtaRaw.label || DEFAULTS.mainCta.label,
        href: mainCtaRaw.href || DEFAULTS.mainCta.href,
        description: mainCtaRaw.description || DEFAULTS.mainCta.description,
      }),
      secondaryCta: secondaryCtaRaw.label
        ? {
            label: String(secondaryCtaRaw.label),
            href: String(secondaryCtaRaw.href || "/map"),
          }
        : DEFAULTS.secondaryCta,
      contact: {
        phone: isDisplayablePhone(contactRaw.phone)
          ? contactRaw.phone
          : undefined,
        email: publicContactEmail,
        telegram:
          contactRaw.telegram || socialRaw.telegram || DEFAULTS.contact.telegram,
        max: contactRaw.max || contactRaw.maxUrl,
        whatsapp: contactRaw.whatsapp,
        vk: contactRaw.vk || socialRaw.vk,
        boosty: contactRaw.boosty || DEFAULTS.contact.boosty,
        youtube: contactRaw.youtube,
        instagram:
          contactRaw.instagram ||
          socialRaw.instagram ||
          DEFAULTS.contact.instagram,
      },
      leadSettings: {
        consentText: String(leadRaw.consentText || DEFAULTS.leadSettings.consentText),
        consentVersion: String(
          leadRaw.consentVersion || DEFAULTS.leadSettings.consentVersion
        ),
        privacyPolicyUrl: String(
          leadRaw.privacyPolicyUrl || DEFAULTS.leadSettings.privacyPolicyUrl
        ),
        primaryMessenger:
          (leadRaw.primaryMessenger as LeadSettings["primaryMessenger"]) ||
          DEFAULTS.leadSettings.primaryMessenger,
        leadNotificationEnabled:
          Boolean(leadRaw.leadNotificationEnabled) && Boolean(notificationEmail),
        leadNotificationEmail: notificationEmail,
        contactCtaLabel: String(
          leadRaw.contactCtaLabel || DEFAULTS.leadSettings.contactCtaLabel
        ),
      },
      footerText: String(raw.footerText || DEFAULTS.footerText),
      footerTagline: String(raw.footerTagline || DEFAULTS.footerTagline),
      socialDisclaimerText: String(
        raw.socialDisclaimerText || DEFAULTS.socialDisclaimerText
      ),
      legacyProjectName: String(
        raw.legacyProjectName || DEFAULTS.legacyProjectName
      ),
      metaDescription: String(
        raw.defaultSeo?.metaDescription ||
          raw.metaDescription ||
          DEFAULTS.metaDescription
      ),
      ogImageUrl:
        mediaUrl(raw.defaultSeo?.ogImage) || mediaUrl(raw.ogImage),
    });
  } catch {
    return formatPublicTextFields(DEFAULTS);
  }
});
