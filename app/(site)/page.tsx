import type { Metadata } from "next";
import { HeroCinematic } from "@/components/sections/hero-cinematic";
import { ScenarioPicker } from "@/components/sections/scenario-picker";
import { AuthorBlock } from "@/components/sections/author-block";
import { SocialProof, type Stat } from "@/components/sections/social-proof";
import { ExplorePreviewSection } from "@/components/sections/explore-preview";
import { BusinessPreviewSection } from "@/components/sections/business-preview";
import { FinalCta } from "@/components/sections/final-cta";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { PhotosPreviewSection } from "@/components/sections/photos-preview";
import { SouvenirsPreviewSection } from "@/components/sections/souvenirs-preview";
import { getSiteSettings } from "@/lib/site-settings";
import { getPhotoLicenseHref } from "@/lib/photo-license";
import { getFeaturedPhotos } from "@/lib/photos";
import { getFeaturedPublicReviews } from "@/lib/public-reviews";
import { hasPublicExperiences } from "@/lib/experiences";
import { CURATED_FALLBACKS } from "@/lib/visual-assets";
import { formatPhotoPlaceLabel, formatPhotoYearLabel } from "@/lib/photo-adapter";
import { BRAND } from "@/lib/brand-constants";
import { CTA, assistWalkHref } from "@/lib/cta-constants";
import { absoluteTitle } from "@/lib/seo/title";
import { canonicalAlternate } from "@/lib/seo/canonical";
import { getPhotoArtPosition } from "@/lib/image-art-direction";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = `${settings.projectName} — ${settings.footerTagline}`;
  return {
    title: absoluteTitle(title),
    description: settings.metaDescription,
    alternates: canonicalAlternate("/"),
    openGraph: {
      title: settings.projectName,
      description: settings.description,
      url: "/",
      ...(settings.ogImageUrl ? { images: [{ url: settings.ogImageUrl }] } : {}),
    },
  };
}

async function getHomeStats(): Promise<Stat[] | undefined> {
  try {
    if (!process.env.DATABASE_URL) return undefined;
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const settings = await payload.findGlobal({ slug: "site-settings" });
    return Array.isArray(settings?.stats) ? (settings.stats as Stat[]) : [];
  } catch {
    return undefined;
  }
}

export default async function HomePage() {
  const [settings, stats, reviews, featuredPhotos, catalogReady] =
    await Promise.all([
      getSiteSettings(),
      getHomeStats(),
      getFeaturedPublicReviews(3),
      getFeaturedPhotos(4),
      hasPublicExperiences(),
    ]);

  const heroPhoto = featuredPhotos[0];
  const previewPhotos = featuredPhotos;
  const heroCtas = catalogReady
    ? [
        {
          label: CTA.discovery.label,
          href: CTA.discovery.href,
          variant: "primary" as const,
        },
        {
          label: CTA.assist.label,
          href: assistWalkHref("hero"),
          variant: "secondary" as const,
        },
      ]
    : [
        {
          label: CTA.mapExplore.label,
          href: CTA.mapExplore.href,
          variant: "primary" as const,
        },
        {
          label: CTA.assist.label,
          href: assistWalkHref("hero"),
          variant: "secondary" as const,
        },
      ];

  return (
    <>
      <HeroCinematic
        badge={settings.heroBadge || BRAND.heroBadge}
        title={settings.heroTitle || BRAND.slogan}
        subtitle={settings.heroSubtitle || BRAND.heroSubtitle}
        imageSrc={heroPhoto?.imageUrl || CURATED_FALLBACKS.hero}
        imageAlt={heroPhoto?.imageAlt || "Иркутск — вид города"}
        imageObjectPosition={getPhotoArtPosition(heroPhoto?.slug)}
        caption={heroPhoto?.title}
        credit={heroPhoto?.authorName}
        creditHref={heroPhoto?.sourceUrl}
        licenseText={heroPhoto?.rightsType === "licensed" ? heroPhoto.licenseText : undefined}
        licenseHref={heroPhoto?.rightsType === "licensed" ? getPhotoLicenseHref(heroPhoto.licenseText) : undefined}
        year={heroPhoto ? formatPhotoYearLabel(heroPhoto) : undefined}
        place={heroPhoto ? formatPhotoPlaceLabel(heroPhoto) : undefined}
        ctas={heroCtas}
      />
      <ScenarioPicker />
      <ExplorePreviewSection limit={3} />
      <AuthorBlock
        name={settings.authorName}
        role={settings.authorRole}
        shortText={settings.authorShortText}
        photoUrl={settings.authorPhotoUrl}
      />
      <SocialProof stats={stats} reviews={reviews} />
      <PhotosPreviewSection photos={previewPhotos} />
      <SouvenirsPreviewSection />
      <BusinessPreviewSection />
      <ContactCtaSection
        variant="default"
        sourceType="home"
        sourceBlock="home-cta"
      />
      <FinalCta
        primaryHref={catalogReady ? CTA.discovery.href : CTA.mapExplore.href}
        primaryLabel={
          catalogReady ? CTA.discovery.label : CTA.mapExplore.label
        }
        supportText={
          catalogReady
            ? "Выберите маршрут или напишите — соберём программу под ваши даты."
            : "Можно начать с материалов о городе или сразу написать — соберём программу под ваши даты."
        }
      />
    </>
  );
}
