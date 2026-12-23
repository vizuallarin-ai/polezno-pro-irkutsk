import { PlaceLinks } from "@/components/sections/place-links";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildPageMetadata } from "@/lib/seo-metadata";
import { getSiteSettings } from "@/lib/site-settings";
import { getPhotoBySlug, getPublishedPhotoSlugs, getSimilarPhotos } from "@/lib/photos";
import { getArPostcardForPhoto } from "@/lib/ar-postcards";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { PhotoDetailClient } from "@/components/photos/photo-detail-client";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { getPhotoArtifactAttribution } from "@/lib/photo-artifact-attribution";

interface PageProps {
  params: Promise<{ slug: string }>;
}

// The URL set at build time is empty; retain the published/readiness query as the runtime gate.
export const dynamicParams = true;

export async function generateStaticParams() {
  const slugs = await getPublishedPhotoSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const photo = await getPhotoBySlug(slug);
  if (!photo) notFound();

  const site = await getSiteSettings();
  const hasMeaningfulCopy = Boolean(photo.description?.trim());
  return buildPageMetadata(
    {
      title: photo.title,
      description: photo.description,
      coverUrl: photo.imageUrl,
      seo: {
        title: photo.title,
        description: photo.description,
      },
    },
    photo.title,
    site,
    {
      path: `/explore/photos/${photo.slug}`,
      // Thin photo-only pages stay crawlable but out of the index until they have real copy.
      robots: hasMeaningfulCopy
        ? { index: true, follow: true }
        : { index: false, follow: true },
    }
  );
}

export default async function PhotoDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const photo = await getPhotoBySlug(slug);
  if (!photo) notFound();

  const similar = await getSimilarPhotos(photo, 4);
  const arPostcard = await getArPostcardForPhoto(photo.id);

  return (
    <PublicPageFrame kind="photo-detail">
      <PhotoDetailClient
        photo={photo}
        similar={similar}
        arPostcard={arPostcard}
        artifactAttribution={getPhotoArtifactAttribution(photo.slug)}
      />
      <PlaceLinks kind="photos" slug={slug} />
      <ContactCtaSection
        variant="photo_detail"
        sourceType="photo"
        sourceSlug={photo.slug}
        sourceTitle={photo.title}
        sourceId={photo.id}
        sourceBlock="photo-detail"
        photoContext={{ id: photo.id, title: photo.title }}
        compact
      />
    </PublicPageFrame>
  );
}
