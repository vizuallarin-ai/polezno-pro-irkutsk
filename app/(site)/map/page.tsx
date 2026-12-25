import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import { RoutesPageClient } from "@/components/routes/routes-page-client";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { getExperienceCatalog } from "@/lib/experiences";
import { draftMode } from "next/headers";

const baseMetadata: Metadata = sectionMetadata("/map", {
  title: "Авторские маршруты и экскурсии по Иркутску",
  description:
    "Авторские прогулки и экскурсии по Иркутску с Алёной Ямщиковой. Выберите формат и оставьте заявку на подходящую дату.",
  alternates: { canonical: "/map" },
});

export async function generateMetadata(): Promise<Metadata> {
  const { isEnabled } = await draftMode();
  return isEnabled ? { ...baseMetadata, robots: { index: false, follow: false } } : baseMetadata;
}

type MapPageProps = {
  searchParams: Promise<{ filter?: string | string[] }>;
};

export default async function MapPage({ searchParams }: MapPageProps) {
  const { isEnabled } = await draftMode();
  const { filter } = await searchParams;
  const { experiences } = await getExperienceCatalog({ draft: isEnabled, editorialOrder: true });
  const filterParam = Array.isArray(filter) ? filter[0] : filter;

  return (
    <PublicPageFrame kind="explorer">
      <RoutesPageClient
        experiences={experiences}
        filterParam={filterParam}
        isDraftPreview={isEnabled}
      />
      <ContactCtaSection variant="route" sourceType="routes" sourceBlock="map-index" />
    </PublicPageFrame>
  );
}
