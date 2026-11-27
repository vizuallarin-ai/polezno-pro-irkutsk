import type { Metadata } from "next";
import { Suspense } from "react";
import { RoutesPageClient } from "@/components/routes/routes-page-client";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { getExperienceCatalog } from "@/lib/experiences";
import { draftMode } from "next/headers";

const baseMetadata: Metadata = {
  title: "Авторские маршруты и экскурсии по Иркутску",
  description:
    "Авторские прогулки и экскурсии по Иркутску с Алёной Ямщиковой. Выберите формат и оставьте заявку на подходящую дату.",
  alternates: { canonical: "/map" },
};

export async function generateMetadata(): Promise<Metadata> {
  const { isEnabled } = await draftMode();
  return isEnabled ? { ...baseMetadata, robots: { index: false, follow: false } } : baseMetadata;
}

export default async function MapPage() {
  const { isEnabled } = await draftMode();
  const { experiences } = await getExperienceCatalog({ draft: isEnabled });

  return (
    <>
      <Suspense fallback={null}>
        <RoutesPageClient experiences={experiences} isDraftPreview={isEnabled} />
      </Suspense>
      <ContactCtaSection variant="route" sourceType="routes" sourceBlock="map-index" />
    </>
  );
}
