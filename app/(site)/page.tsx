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
import { getNavigation } from "@/lib/navigation";
import { HomeTopicSection } from "@/components/sections/home-topic-section";
import { getPhotoLicenseHref } from "@/lib/photo-license";
import { getFeaturedPhotos, getHomeHeroPhoto } from "@/lib/photos";
import { getFeaturedPublicReviews } from "@/lib/public-reviews";
import { hasPublicExperiences } from "@/lib/experiences";
import { CURATED_FALLBACKS } from "@/lib/visual-assets";
import { formatPhotoPlaceLabel, formatPhotoYearLabel } from "@/lib/photo-adapter";
import { BRAND } from "@/lib/brand-constants";
import { absoluteTitle } from "@/lib/seo/title";
import { canonicalAlternate } from "@/lib/seo/canonical";
import { getPhotoArtPosition } from "@/lib/image-art-direction";
import { getHomeCtas } from "@/lib/home-ctas";
import { PlacesPreviewSection } from "@/components/sections/places-preview";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = `${settings.projectName} - ${settings.footerTagline}`;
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
  const [settings, stats, reviews, heroPhoto, previewPhotos, catalogReady, navigation] =
    await Promise.all([
      getSiteSettings(),
      getHomeStats(),
      getFeaturedPublicReviews(3),
      getHomeHeroPhoto(),
      getFeaturedPhotos(4),
      hasPublicExperiences(),
      getNavigation(),
    ]);

  const clubNavigation = [...navigation.primaryLinks, ...navigation.moreLinks]
    .find((item) => item.id === "club");

  const heroCtas = getHomeCtas("home-hero", settings.homeCtas);

  return (
    <>
      <HeroCinematic
        badge={settings.heroBadge || BRAND.heroBadge}
        title={settings.heroTitle}
        subtitle={settings.heroSubtitle}
        description={settings.heroDescription}
        imageSrc={heroPhoto?.imageUrl || CURATED_FALLBACKS.hero}
        imageAlt={heroPhoto?.imageAlt || "Иркутск - вид города"}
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
      <AuthorBlock
        name={settings.authorName}
        role={settings.authorRole}
        shortText={settings.authorShortText}
        photoUrl={settings.authorPhotoUrl}
        photoCredit={settings.authorPhotoCredit}
      />
      <div id="scenarios">
        <ScenarioPicker
          scenarios={settings.homeScenarios}
          eyebrow={settings.homeCopy.scenariosEyebrow}
          title={settings.homeCopy.scenariosTitle}
        />
      </div>
      <SocialProof
        stats={stats}
        reviews={reviews}
        reviewsTitle={settings.homeCopy.trustReviewsTitle}
        approachTitle={settings.homeCopy.trustApproachTitle}
        approachHighlights={settings.homeCopy.trustHighlights}
      />
      <PhotosPreviewSection photos={previewPhotos} copy={settings.homeCopy} />
      <PlacesPreviewSection />
      <SouvenirsPreviewSection copy={settings.homeCopy} />
      <HomeTopicSection
        {...settings.homeTopics.baikal}
        href="/contact?intent=walk&sourceBlock=baikal#lead-form"
      />
      <ExplorePreviewSection limit={3} copy={settings.homeCopy} />
      <BusinessPreviewSection copy={settings.homeCopy} />
      <ContactCtaSection
        variant="default"
        sourceType="home"
        sourceBlock="home-cta"
      />
      {clubNavigation ? (
        <HomeTopicSection
          {...settings.homeTopics.club}
          href={clubNavigation.href}
          external={clubNavigation.external}
        />
      ) : null}
      <FinalCta
        supportText={
          settings.homeCopy.finalDescription ||
            (catalogReady
              ? settings.homeCopy.finalCatalogDescription
              : settings.homeCopy.finalCatalogEmptyDescription)
        }
        eyebrow={settings.homeCopy.finalEyebrow}
        title={settings.homeCopy.finalTitle}
        ctaOverrides={settings.homeCtas}
      />
    </>
  );
}
