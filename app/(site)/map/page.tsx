import type { Metadata } from "next";
import { Suspense } from "react";
import { RoutesPageClient } from "@/components/routes/routes-page-client";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { getExperienceCatalog } from "@/lib/experiences";

export const metadata: Metadata = {
  title: "Авторские маршруты и экскурсии по Иркутску",
  description:
    "Авторские прогулки и экскурсии по Иркутску с Алёной Ямщиковой. Выберите формат и оставьте заявку на подходящую дату.",
  alternates: { canonical: "/map" },
};

export default async function MapPage() {
  const { experiences } = await getExperienceCatalog();

  return (
    <>
      <Suspense fallback={null}>
        <RoutesPageClient experiences={experiences} />
      </Suspense>
      <ContactCtaSection variant="route" sourceType="routes" sourceBlock="map-index" />
    </>
  );
}
