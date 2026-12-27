import { ManagedText } from "@/components/cms/managed-text";
import { sectionMetadata } from "@/lib/seo-metadata";
import { robotsForContentPresence } from "@/lib/seo/robots-policy";
import { buildContactHref } from "@/lib/cta-constants";
import { articleRelatedPresentation } from "@/lib/place-detail-presentation";
import { PlaceLinks } from "@/components/sections/place-links";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Clock } from "lucide-react";
import { CityImage } from "@/components/visual/city-image";
import { VisualEmptyState } from "@/components/visual/visual-empty-state";
import { VISUAL_EMPTY_COPY } from "@/lib/visual-assets";
import { Badge } from "@/components/ui/badge";
import { LexicalContent } from "@/components/cms/lexical-content";
import {
  ArticleCtaBlock,
  RelatedExcursionBlock,
  RelatedRouteBlock,
} from "@/components/cms/related-blocks";
import { ContentContinue } from "@/components/cms/content-continue";
import { RelatedSouvenirsBlock } from "@/components/souvenirs/related-souvenirs-block";
import {
  ExploreBreadcrumbs,
  ExploreSimilarMaterials,
} from "@/components/explore/explore-breadcrumbs";
import { ExploreMaterialCard } from "@/components/explore/explore-material-card";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { JsonLd } from "@/components/seo/json-ld";
import {
  categoryPageTitle,
  exploreCategoryLabel,
  exploreCategoryMeta,
  isExploreCategorySlug,
} from "@/lib/explore-constants";
import {
  getExploreMaterial,
  getExploreMaterialsByCategory,
  getSimilarExploreMaterials,
} from "@/lib/explore";
import { getExcursionBySlug } from "@/lib/excursions";
import { getPhotoByMediaId } from "@/lib/photos";
import { catalogCardImageUrl } from "@/lib/catalog-card-media";
import { getPhotoLicenseHref } from "@/lib/photo-license";
import { hasPublicExperiences } from "@/lib/experiences";
import { articleSchema, breadcrumbSchema } from "@/lib/jsonld";
import { buildPageMetadata } from "@/lib/seo-metadata";
import { getSiteSettings } from "@/lib/site-settings";
import { getSiteUrl } from "@/lib/site-url";
import { getProductsForArticle } from "@/lib/souvenirs";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { BRAND } from "@/lib/brand-constants";
import { draftMode, headers } from "next/headers";
import { getPayloadClient } from "@/lib/payload";
import { isEditorialRole, roleOf, type UserWithRole } from "@/payload/roles";
import { getExploreMaterialForStaffPreview } from "@/lib/explore";

interface PageProps {
  params: Promise<{ slug: string }>;
}

// Published CMS articles added after build are rendered on demand; the query below remains publication-filtered.
export const dynamicParams = true;

async function getPageMaterial(slug: string) {
  const draft = await draftMode();
  if (!draft.isEnabled) return getExploreMaterial(slug);

  const payload = await getPayloadClient();
  const auth = await payload.auth({ headers: await headers() });
  const user = auth.user as UserWithRole | null;
  if (!user || !isEditorialRole(roleOf(user))) return null;
  return getExploreMaterialForStaffPreview(slug, user);
}

export async function generateStaticParams() {
  // Generate public article and topic pages on their first request against the runtime CMS.
  return [];
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;

  if (isExploreCategorySlug(slug)) {
    const meta = exploreCategoryMeta(slug)!;
    return sectionMetadata(`/explore/${slug}`, {
      robots: robotsForContentPresence((await getExploreMaterialsByCategory(slug)).length > 0),
      title: categoryPageTitle(meta.label),
      description: meta.seoDescription,
      alternates: { canonical: `/explore/${slug}` },
      openGraph: {
        title: categoryPageTitle(meta.label),
        description: meta.seoDescription,
        url: `/explore/${slug}`,
      },
    });
  }

  const article = await getPageMaterial(slug);
  if (!article) notFound();

  const draft = await draftMode();

  const site = await getSiteSettings();
  const metadata = buildPageMetadata(
    {
      title: article.seoTitle || String(article.title),
      excerpt: String(article.excerpt || ""),
      seo: {
        title: article.seoTitle,
        description: article.seoDescription,
      },
      coverUrl: article.coverUrl,
    },
    String(article.title),
    site,
    { path: `/explore/${article.slug}`, ogType: "article" }
  );
  if (draft.isEnabled) metadata.robots = { index: false, follow: false };
  return metadata;
}

export default async function ExploreSlugPage({ params }: PageProps) {
  const { slug } = await params;

  if (isExploreCategorySlug(slug)) {
    const categoryMeta = exploreCategoryMeta(slug)!;
    const materials = await getExploreMaterialsByCategory(slug);

    return (
      <div className="pt-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-16">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors duration-200 mb-10"
          >
            <ArrowLeft size={12} />
            Все разделы
          </Link>

          <header className="mb-16 max-w-2xl">
            <p className="type-eyebrow text-muted-foreground mb-4">
              <ManagedText field="explore_slug_01" />
            </p>
            <h1 className="type-page-title text-foreground mb-4">
              <ManagedText field={"explore_cat_" + slug.replace(/-/g, "_") + "_title"} fallback={categoryMeta.label} />
            </h1>
            <p className="type-lead text-muted-foreground">
              <ManagedText field={"explore_cat_" + slug.replace(/-/g, "_") + "_subtitle"} fallback={categoryMeta.description} />
            </p>
          </header>

          {materials.length === 0 ? (
            <VisualEmptyState
              message={slug === "baikal" ? "Материалов о Байкале пока нет. Если планируете поездку из Иркутска, обсудите даты и формат с Алёной." : VISUAL_EMPTY_COPY.materials}
              actionLabel={slug === "baikal" ? "Обсудить поездку на Байкал" : "Смотреть все материалы"}
              actionHref={slug === "baikal" ? buildContactHref({ intent: "baikal", sourceBlock: "baikal" }) : "/explore"}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
              {materials.map((material) => (
                <ExploreMaterialCard key={material.id} material={material} headingLevel={2} />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const article = await getPageMaterial(slug);
  if (!article) notFound();

  const [similar, relatedSouvenirs, catalogReady, relatedExcursion, candidateCoverPhoto] =
    await Promise.all([
      getSimilarExploreMaterials(slug, article.category, 3),
      getProductsForArticle(slug),
      hasPublicExperiences(),
      article.relatedExcursionSlug
        ? getExcursionBySlug(article.relatedExcursionSlug)
        : Promise.resolve(null),
      article.coverMediaId ? getPhotoByMediaId(article.coverMediaId) : Promise.resolve(null),
    ]);

  const coverFile = catalogCardImageUrl(article.coverUrl);
  const coverPhoto = coverFile && candidateCoverPhoto && catalogCardImageUrl(candidateCoverPhoto.originalImageUrl) === coverFile ? candidateCoverPhoto : null;
  const routeHref = article.relatedRoute ? `/map/${article.relatedRoute.slug}` : undefined;
  const excursionHref = relatedExcursion ? `/excursions/${relatedExcursion.slug}` : undefined;
  const relatedPresentation = articleRelatedPresentation({
    relatedRouteSlug: article.relatedRoute?.slug,
    relatedExcursionSlug: article.relatedExcursionSlug,
    articleSlug: String(article.slug),
    ctaLink: article.ctaLink,
  }, [routeHref, excursionHref].filter((href): href is string => !!href), catalogReady);

  const BASE_URL = getSiteUrl();
  const displayTitle = String(article.title);
  const articleJsonLd = articleSchema({
    title: String(article.title),
    description: String(article.excerpt || ""),
    url: `${BASE_URL}/explore/${article.slug}`,
      imageUrl: article.coverUrl || undefined,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    authorName: article.authorName || undefined,
  });
  const breadcrumb = breadcrumbSchema([
    { label: "Главная", href: "/" },
    { label: "Исследовать", href: "/explore" },
    {
      label: exploreCategoryLabel(article.category),
      href: `/explore/${article.category}`,
    },
    { label: String(article.title), href: `/explore/${article.slug}` },
  ]);

  return (
    <PublicPageFrame kind="article-detail"><article className="e5-article pt-24">
      <JsonLd data={[articleJsonLd, breadcrumb]} />
      <div className="e5-article-shell">
        <div className="e5-article-head">
        <ExploreBreadcrumbs
          items={[
            { label: "Исследовать", href: "/explore" },
            {
              label: exploreCategoryLabel(article.category),
              href: `/explore/${article.category}`,
            },
          ]}
        />

        <header className="mb-10">
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <span className="type-eyebrow">{exploreCategoryLabel(article.category)}</span>
            {article.readTime && (
              <>
                <span className="type-meta text-muted-foreground flex items-center gap-1">
                  <Clock size={11} />
                  {article.readTime} мин чтения
                </span>
              </>
            )}
            {article.isHiddenGem && (
              <Badge variant="ice">Неочевидное</Badge>
            )}
          </div>

          <h1 className="type-page-title mb-5 max-w-[25ch] text-balance wrap-anywhere text-foreground">
            {displayTitle}
          </h1>
          {article.subtitle && <p className="e5-article-subtitle">{article.subtitle}</p>}

          {article.excerpt && (
            <p className="type-lead max-w-[60ch] text-muted-foreground">
              {String(article.excerpt)}
            </p>
          )}
        <p className="mb-6 text-sm text-muted-foreground">
          Автор:{" "}
          {article.authorName && String(article.authorName) !== BRAND.authorName ? (
            String(article.authorName)
          ) : (
            <Link
              href="/about"
              className="underline underline-offset-4 hover:text-foreground transition-colors"
            >
              {String(article.authorName || BRAND.authorName)}
            </Link>
          )}
        </p>

        </header>
        </div>

        {article.coverUrl && (
          <CityImage
            src={article.coverUrl}
            editorialCrop={article.editorialCrop}
            alt={coverPhoto?.imageAlt || String(article.title)}
            aspectRatio="video"
            sizes="(max-width: 1390px) 100vw, 1260px"
            priority
            className="e5-article-cover"
            rounded
            captionBelow
            captionClassName="border-b border-border pb-3"
            caption={coverPhoto?.title}
            credit={coverPhoto?.authorName}
            creditModification={coverPhoto ? coverPhoto.artifactAttribution?.modificationNote : undefined}
            creditPhotoTitle={coverPhoto ? coverPhoto.artifactAttribution?.sourceTitle : undefined}
            creditHref={coverPhoto?.sourceUrl}
            sourceLabel={coverPhoto?.sourceName}
            licenseText={coverPhoto?.rightsType === "licensed" ? coverPhoto.licenseText : undefined}
            licenseHref={coverPhoto?.rightsType === "licensed" ? getPhotoLicenseHref(coverPhoto.licenseText) : undefined}
          />
        )}

        <LexicalContent
          articleLayout
          data={article.content as never}
          className="prose-editorial e5-article-body text-foreground"
        />

      <div className="e5-reading-related">
        <PlaceLinks kind="articles" slug={slug} presentation="article-context" />
        {article.relatedRoute && (
          <RelatedRouteBlock route={article.relatedRoute} intro={relatedPresentation.duplicateHref && relatedPresentation.duplicateHref === routeHref ? article.ctaText : undefined} />
        )}

        {relatedExcursion ? (
          <RelatedExcursionBlock
            intro={relatedPresentation.duplicateHref && relatedPresentation.duplicateHref === excursionHref ? article.ctaText : undefined}
            excursion={{
              slug: relatedExcursion.slug,
              title: relatedExcursion.title,
              shortDescription: relatedExcursion.shortDescription,
              coverUrl: relatedExcursion.coverUrl,
              price: relatedExcursion.price,
            }}
          />
        ) : null}

        {relatedPresentation.standaloneCta && <ArticleCtaBlock
          articleSlug={String(article.slug)}
          relatedRouteSlug={article.relatedRoute?.slug}
          relatedExcursionSlug={article.relatedExcursionSlug}
          ctaText={article.ctaText}
          ctaLink={article.ctaLink}
          hasExperiences={catalogReady}
        />}

        <ExploreSimilarMaterials
          materials={similar}
          category={article.category}
        />

        <ContentContinue
          articleSlug={String(article.slug)}
          hasExperiences={catalogReady}
          showAssist={false}
          showDiscovery={relatedPresentation.showContinueDiscovery}
        />

        <RelatedSouvenirsBlock products={relatedSouvenirs} />
        </div>
      </div>

      <ContactCtaSection
        variant="material"
        sourceType="material"
        sourceSlug={String(article.slug)}
        sourceTitle={String(article.title)}
        sourceId={String(article.id)}
        sourceBlock="article-bottom"
        materialContext={{
          id: String(article.id),
          slug: String(article.slug),
          title: String(article.title),
        }}
      />
    </article></PublicPageFrame>
  );
}
