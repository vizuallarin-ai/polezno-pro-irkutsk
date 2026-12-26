import { mediaEditorialCrop, type EditorialCrop } from "./editorial-crop";
import { reviewedOwnerPhotoInfoId, type OwnerPhotoAttribution } from "@/lib/reviewed-owner-photo-info";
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
import {
  isDisplayablePhone,
  normalizePublicEmail,
  normalizePublicHttpsUrl,
} from "@/lib/contact-display";
import { formatPublicTextFields } from "@/lib/typography/russian";
import {
  HOME_COPY_DEFAULTS,
  resolveAboutCopy,
  resolveHomeCopy,
  resolveHomeScenarios,
  resolveHomeTopics,
  type AboutCopy,
  type HomeCopy,
  type HomeScenario,
  type HomeTopic,
} from "@/lib/home-content";
import { resolveHomeCtaOverrides, type HomeCtaOverrides } from "@/lib/home-ctas";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";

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
  heroDescription: string;
  homeCopy: HomeCopy;
  homeFreshnessEnabled: boolean;
  homeScenarios: HomeScenario[];
  homeTopics: Record<HomeTopic["id"], HomeTopic>;
  homeCtas: HomeCtaOverrides;
  aboutCopy: AboutCopy;
  aboutManifesto?: SerializedEditorState | null;
  authorName: string;
  authorRole: string;
  authorShortText: string;
  authorPhotoUrl?: string;
  authorEditorialCrop?: EditorialCrop;
  authorPhotoCredit?: string;
  authorPhotoAttribution?: OwnerPhotoAttribution;
  mainCta: { label: string; href: string; description?: string };
  secondaryCta?: { label: string; href: string };
  contact: SiteContacts;
  leadSettings: LeadSettings;
  footerText: string;
  footerTagline: string;
  socialDisclaimerText: string;
  legacyProjectName: string;
  metaDescription: string;
  aboutSeoTitle: string;
  aboutSeoDescription: string;
  ogImageUrl?: string;
};

const DEFAULTS: SiteSettingsData = {
  projectName: BRAND.projectName,
  projectDescriptor: "Авторский навигатор по городу от Алёны Ямщиковой",
  description: BRAND.projectDescriptor,
  city: "Иркутск",
  heroTitle: "Здесь про любовь к Иркутску",
  heroSubtitle: "Всё, чтобы влюбиться в этот город с великой историей",
  heroBadge: BRAND.heroBadge,
  heroDescription: HOME_COPY_DEFAULTS.heroDescription,
  homeCopy: resolveHomeCopy(undefined),
  homeFreshnessEnabled: false,
  homeScenarios: resolveHomeScenarios(undefined),
  homeTopics: resolveHomeTopics(undefined),
  homeCtas: {},
  aboutCopy: resolveAboutCopy(undefined),
  aboutManifesto: null,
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
  aboutSeoTitle: "О проекте - манифест «Полезно про Иркутск»",
  aboutSeoDescription:
    "История и философия «Полезно про Иркутск». Почему мы создаём авторский навигатор по Иркутску и Байкалу.",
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

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

const LEGACY_HERO_TITLE = "Иркутск без штампов";
const LEGACY_HERO_SUBTITLE =
  "Полезно про Иркутск - авторский навигатор Алёны Ямщиковой по Иркутску: самостоятельные маршруты, экскурсии с гидом и программы для бизнеса.";
const LEGACY_HERO_SUBTITLE_SHORT =
  "Полезно про Иркутск - авторский навигатор Алёны Ямщиковой: маршруты для самостоятельных прогулок, экскурсии с гидом и программы для бизнеса.";
const LEGACY_PROJECT_DESCRIPTOR = "Авторский навигатор Алёны Ямщиковой";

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

    const homeContent = recordValue(raw.homeContent);
    const scenarios = recordValue(homeContent.scenarios);
    const sections = recordValue(homeContent.sections);
    const trust = recordValue(sections.trust);
    const trustHighlights = recordValue(trust.highlights);
    const photos = recordValue(sections.photos);
    const explore = recordValue(sections.explore);
    const souvenirs = recordValue(sections.souvenirs);
    const business = recordValue(sections.business);
    const baikal = recordValue(sections.baikal);
    const finalCta = recordValue(sections.finalCta);
    const rawHeroTitle = String(raw.heroTitle ?? "").trim();
    const rawHeroSubtitle = String(raw.heroSubtitle ?? "").trim();

    const contactRaw = (raw.contact || {}) as Record<string, string | undefined>;
    const socialRaw = (raw.socialLinks || {}) as Record<string, string | undefined>;
    const leadRaw = (raw.leadSettings || {}) as Record<string, string | boolean | undefined>;
    const mainCtaRaw = (raw.mainCta || {}) as Record<string, string | undefined>;
    const secondaryCtaRaw = (raw.secondaryCta || {}) as Record<
      string,
      string | undefined
    >;
    const publicContactEmail = normalizePublicEmail(contactRaw.email) ||
      normalizePublicEmail(process.env.PUBLIC_CONTACT_EMAIL);
    const notificationEmail = process.env.EMAIL_TO?.trim() || undefined;

    const authorName = String(
      raw.authorName || raw.founderName || DEFAULTS.authorName
    );
    const authorMediaId = mediaId(raw.authorPhoto) ?? mediaId(raw.founderPhoto);
    const authorPhotoRecord = authorMediaId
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
        ).docs[0]
      : undefined;
    const selectedAuthorMedia = mediaUrl(raw.authorPhoto) ? raw.authorPhoto : raw.founderPhoto;
    const authorPhotoCredit = authorPhotoRecord?.authorName || undefined;
    const authorPhotoInfoId = authorPhotoRecord && mediaId(selectedAuthorMedia) === authorMediaId
      ? reviewedOwnerPhotoInfoId({...authorPhotoRecord, image: selectedAuthorMedia}) : undefined;
    // Keep the previous compact fallback for all other records; expose only the
    // reviewed published source fields of the explicitly authorized icon mode.
    const authorPhotoAttribution = authorPhotoRecord && authorPhotoInfoId ? {
      sourceLabel: authorPhotoRecord.sourceName || undefined,
      sourceUrl: authorPhotoRecord.sourceUrl || undefined,
      reviewedOwnerPhotoId: authorPhotoInfoId,
    } : undefined;

    return formatPublicTextFields({
      projectName: String(raw.projectName || DEFAULTS.projectName),
      projectDescriptor: raw.projectDescriptor === LEGACY_PROJECT_DESCRIPTOR
        ? DEFAULTS.projectDescriptor
        : String(raw.projectDescriptor || DEFAULTS.projectDescriptor),
      description: String(raw.description || DEFAULTS.description),
      city: String(raw.city || DEFAULTS.city),
      heroTitle: rawHeroTitle === LEGACY_HERO_TITLE
        ? DEFAULTS.heroTitle
        : rawHeroTitle || DEFAULTS.heroTitle,
      heroSubtitle: rawHeroSubtitle === LEGACY_HERO_SUBTITLE || rawHeroSubtitle === LEGACY_HERO_SUBTITLE_SHORT
        ? DEFAULTS.heroSubtitle
        : rawHeroSubtitle || DEFAULTS.heroSubtitle,
      heroBadge: String(raw.heroBadge || DEFAULTS.heroBadge),
      heroDescription: typeof raw.heroDescription === "string"
        ? raw.heroDescription
        : DEFAULTS.heroDescription,
      homeFreshnessEnabled: raw.homeFreshnessEnabled === true,
      homeCopy: resolveHomeCopy({
        heroDescription: raw.heroDescription,
        scenariosEyebrow: scenarios.eyebrow,
        scenariosTitle: scenarios.title,
        trustReviewsTitle: trust.reviewsTitle,
        trustApproachTitle: trust.approachTitle,
        trustHighlights,
        photosEyebrow: photos.eyebrow,
        photosTitle: photos.title,
        photosDescription: photos.description,
        photosCtaLabel: photos.ctaLabel,
        exploreEyebrow: explore.eyebrow,
        exploreTitle: explore.title,
        exploreDescription: explore.description,
        exploreCtaLabel: explore.ctaLabel,
        souvenirsEyebrow: souvenirs.eyebrow,
        souvenirsTitle: souvenirs.title,
        souvenirsDescription: souvenirs.description,
        souvenirsCtaLabel: souvenirs.ctaLabel,
        businessEyebrow: business.eyebrow,
        businessTitle: business.title,
        businessDescription: business.description,
        businessCtaLabel: business.ctaLabel,
        baikalTitle: baikal.title,
        baikalDescription: baikal.description,
        baikalCtaLabel: baikal.ctaLabel,
        finalEyebrow: finalCta.eyebrow,
        finalTitle: finalCta.title,
        finalDescription: finalCta.description,
        finalCatalogDescription: homeContent.finalCatalogDescription,
        finalCatalogEmptyDescription: homeContent.finalCatalogEmptyDescription,
      }),
      homeScenarios: resolveHomeScenarios(scenarios),
      homeTopics: resolveHomeTopics(sections),
      homeCtas: resolveHomeCtaOverrides(homeContent.ctaCopy),
      aboutCopy: resolveAboutCopy(raw.aboutCopy),
      aboutManifesto: raw.manifesto && typeof raw.manifesto === "object"
        ? raw.manifesto as SerializedEditorState
        : null,
      authorName,
      authorRole: String(raw.authorRole || DEFAULTS.authorRole),
      authorShortText: String(raw.authorShortText || DEFAULTS.authorShortText),
      authorPhotoUrl:
        mediaUrl(raw.authorPhoto) || mediaUrl(raw.founderPhoto),
      authorEditorialCrop: mediaEditorialCrop(mediaUrl(raw.authorPhoto) ? raw.authorPhoto : raw.founderPhoto),
      authorPhotoCredit,
      authorPhotoAttribution,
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
        telegram: normalizePublicHttpsUrl(contactRaw.telegram),
        max: normalizePublicHttpsUrl(contactRaw.max),
        whatsapp: normalizePublicHttpsUrl(contactRaw.whatsapp),
        vk: normalizePublicHttpsUrl(contactRaw.vk || socialRaw.vk),
        boosty: normalizePublicHttpsUrl(contactRaw.boosty || DEFAULTS.contact.boosty),
        youtube: normalizePublicHttpsUrl(contactRaw.youtube),
        instagram: normalizePublicHttpsUrl(contactRaw.instagram),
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
      aboutSeoTitle: String(raw.aboutSeoTitle || DEFAULTS.aboutSeoTitle),
      aboutSeoDescription: String(
        raw.aboutSeoDescription || DEFAULTS.aboutSeoDescription
      ),
      ogImageUrl:
        mediaUrl(raw.defaultSeo?.ogImage) || mediaUrl(raw.ogImage),
    });
  } catch {
    return formatPublicTextFields(DEFAULTS);
  }
});
