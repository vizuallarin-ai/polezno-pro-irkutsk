import { PlaceLinks } from "@/components/sections/place-links";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RouteDetailClient } from "@/components/routes/route-detail-client";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { RouteViewTracker } from "@/components/analytics/view-trackers";
import { JsonLd } from "@/components/seo/json-ld";
import { getExcursionForRoute } from "@/lib/excursions";
import { getRoutePageData, getPublishedRouteSlugs } from "@/lib/routes";
import { routeToExperience } from "@/lib/experiences";
import { getProductsForRoute } from "@/lib/souvenirs";
import { breadcrumbSchema, touristTripSchema } from "@/lib/jsonld";
import { getSiteUrl } from "@/lib/site-url";
import { buildPageMetadata } from "@/lib/seo-metadata";

interface PageProps {
  params: Promise<{ slug: string }>;
}

/** Editor-managed route details and their partner stamps must reflect each request. */
export const dynamic = "force-dynamic";
export const dynamicParams = true;

export async function generateStaticParams() {
  const slugs = await getPublishedRouteSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { route } = await getRoutePageData(slug);
  if (!route) notFound();

  return buildPageMetadata(
    {
      title: route.title,
      description: route.description,
      coverUrl: route.coverImage,
    },
    `${route.title} - маршрут по Иркутску`,
    undefined,
    { path: `/map/${route.slug}` }
  );
}

export default async function RouteDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const [{ route, similar, source }, relatedExcursion, relatedSouvenirs] = await Promise.all([
    getRoutePageData(slug),
    getExcursionForRoute(slug),
    getProductsForRoute(slug),
  ]);

  if (!route) notFound();

  const siteUrl = getSiteUrl();
  const coverUrl = route.coverImage
    ? route.coverImage.startsWith("http")
      ? route.coverImage
      : `${siteUrl}${route.coverImage}`
    : undefined;

  return (
    <PublicPageFrame kind="route-detail">
      <JsonLd
        data={[
          touristTripSchema({
            title: route.title,
            description: route.description,
            url: `${siteUrl}/map/${route.slug}`,
            duration: route.duration,
            imageUrl: coverUrl,
          }),
          breadcrumbSchema([
            { label: "Главная", href: "/" },
            { label: "Маршруты", href: "/map" },
            { label: route.title, href: `/map/${route.slug}` },
          ]),
        ]}
      />
      <RouteViewTracker slug={route.slug} title={route.title} />
      <RouteDetailClient
        route={route}
        similar={similar.map(r=>{
          const {coverAlt,coverCredit}=routeToExperience(r);
          return {...r,coverAlt,coverCredit};
        })}
        savePublicRoute={source === "cms"}
        relatedExcursionSlug={relatedExcursion?.slug ?? null}
        relatedSouvenirs={relatedSouvenirs}
      />
      <PlaceLinks kind="walks" slug={slug} />
      {route.isGuidedAvailable !== false && <ContactCtaSection
        variant="route_detail"
        sourceType="route"
        sourceSlug={route.slug}
        sourceTitle={route.title}
        sourceId={route.id}
        sourceBlock="route-detail-cta"
        routeContext={{ id: route.id, slug: route.slug, title: route.title }}
        compact
        showForm
        formId="lead-form"
      />}
    </PublicPageFrame>
  );
}
