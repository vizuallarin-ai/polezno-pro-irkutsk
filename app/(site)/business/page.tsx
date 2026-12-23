import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import { BusinessPageContent } from "@/components/business/business-page-content";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { BUSINESS_SEO } from "@/lib/business-constants";
import { getBusinessPageData } from "@/lib/business-data";
import { getSiteSettings } from "@/lib/site-settings";
import { getSiteUrl } from "@/lib/site-url";
import { draftMode } from "next/headers";

const baseMetadata: Metadata = sectionMetadata("/business", {
  title: BUSINESS_SEO.title,
  description: BUSINESS_SEO.description,
  alternates: {
    canonical: BUSINESS_SEO.canonicalPath,
  },
  openGraph: {
    title: BUSINESS_SEO.title,
    description: BUSINESS_SEO.description,
    url: `${getSiteUrl()}${BUSINESS_SEO.canonicalPath}`,
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const { isEnabled } = await draftMode();
  return isEnabled ? { ...baseMetadata, robots: { index: false, follow: false } } : baseMetadata;
}

interface BusinessPageProps {
  searchParams: Promise<{
    taskType?: string;
    route?: string;
    excursion?: string;
    sourceBlock?: string;
    sourceTitle?: string;
    format?: string;
    previewService?: string;
  }>;
}

function buildInitialMessage(params: {
  taskType?: string;
  route?: string;
  excursion?: string;
  sourceTitle?: string;
  format?: string;
}): string | undefined {
  const parts: string[] = [];
  if (params.taskType === "partner_program") {
    parts.push("Интересует участие в проекте «Паспорт путешественника»");
  }
  if (params.sourceTitle) {
    parts.push(`Интересует: ${params.sourceTitle}`);
  } else if (params.excursion) {
    parts.push(`Интересует экскурсия: ${params.excursion}`);
  } else if (params.route) {
    parts.push(`Интересует маршрут: ${params.route}`);
  }
  if (params.format === "corporate") {
    parts.push("Формат: корпоратив / программа");
  }
  return parts.length > 0 ? parts.join(". ") : undefined;
}

export default async function BusinessPage({ searchParams }: BusinessPageProps) {
  const params = await searchParams;
  const { isEnabled } = await draftMode();
  const [{ corporateRoutes, businessArticles, businessDirections }, settings] = await Promise.all([
    getBusinessPageData({ draft: isEnabled, previewSlug: params.previewService }),
    getSiteSettings(),
  ]);

  return (
    <PublicPageFrame kind="business">
      <BusinessPageContent
        corporateRoutes={corporateRoutes}
        businessArticles={businessArticles}
        businessDirections={businessDirections}
        isPreview={isEnabled && Boolean(params.previewService)}
        initialTaskType={params.taskType === "training" ? "staff_training" : params.taskType}
        initialRouteSlug={params.route}
        initialExcursionSlug={params.excursion}
        initialSourceBlock={params.sourceBlock || "hero"}
        initialMessage={buildInitialMessage(params)}
        initialSourceTitle={params.sourceTitle || (params.taskType === "partner_program" ? "Паспорт путешественника - партнёрство" : undefined)}
        fallbackContact={settings.contact}
      />
      <ContactCtaSection
        variant="business"
        sourceType="business"
        sourceBlock="business-bottom"
        messengersOnly
      />
    </PublicPageFrame>
  );
}
