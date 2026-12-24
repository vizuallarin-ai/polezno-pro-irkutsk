import { ManagedText } from "@/components/cms/managed-text";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { RelatedMaterialLink, RelatedMaterialLinks } from "@/components/design-system/related-material-links";
import { ArrowLeft, MapPin } from "lucide-react";
import { LexicalContent } from "@/components/cms/lexical-content";
import { RelatedRouteBlock } from "@/components/cms/related-blocks";
import { ArPostcardPreorderForm } from "@/components/ar-postcards/ar-postcard-preorder-form";
import { PostcardEffectPlayer } from "@/components/ar-postcards/postcard-effect-player";
import { JsonLd } from "@/components/seo/json-ld";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { breadcrumbSchema } from "@/lib/jsonld";
import { PHOTO_RIGHTS_LABELS } from "@/lib/content-labels";
import { buildPageMetadata } from "@/lib/seo-metadata";
import { getSiteSettings } from "@/lib/site-settings";
import {
  getArPostcardBySlug,
  getPublishedArPostcardSlugs,
} from "@/lib/ar-postcards";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { effectTypeLabel } from "@/lib/ar-postcard-adapter";

interface PageProps {
  params: Promise<{ slug: string }>;
}

// The URL set at build time is empty; retain the published/readiness query as the runtime gate.
export const dynamicParams = true;

export async function generateStaticParams() {
  const slugs = await getPublishedArPostcardSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const postcard = await getArPostcardBySlug(slug);
  if (!postcard) notFound();

  const site = await getSiteSettings();
  return buildPageMetadata(
    {
      title: postcard.seo?.title || postcard.title,
      shortDescription: postcard.shortDescription || "",
      seo: {
        title: postcard.seo?.title,
        description: postcard.seo?.description,
        image: postcard.seo?.image,
      },
      coverUrl: postcard.coverImageUrl || postcard.postcardImageUrl || undefined,
    },
    postcard.title,
    site,
    { path: `/ar-postcards/${postcard.slug}` }
  );
}

export default async function ArPostcardDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const postcard = await getArPostcardBySlug(slug);
  if (!postcard) notFound();

  const breadcrumb = breadcrumbSchema([
    { label: "Главная", href: "/" },
    { label: "AR-открытки", href: "/ar-postcards" },
    { label: postcard.title, href: `/ar-postcards/${postcard.slug}` },
  ]);

  const placeLabel = [postcard.street, postcard.place, postcard.year]
    .filter(Boolean)
    .join(" · ");

  return (
    <PublicPageFrame kind="ar-postcard-detail"><article className="pt-24">
      <JsonLd data={[breadcrumb]} />
      <div className="mx-auto max-w-7xl px-6 lg:px-8 py-12">
        <Link
          href="/ar-postcards"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors duration-200 mb-12"
        >
          <ArrowLeft size={12} />
          К каталогу открыток
        </Link>

        {postcard.isDiscontinued && (
          <div className="mb-8 border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
            Эта открытка снята с печати, но цифровая история остаётся доступной.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
          <div>
            {postcard.postcardImageUrl && (
              <div className="relative aspect-[4/5] mb-6 overflow-hidden border border-border bg-muted rounded-[var(--sh-radius-media)]">
                <Image
                  src={postcard.postcardImageUrl}
                  alt={postcard.postcardImageAlt}
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                />
              </div>
            )}
            <PostcardEffectPlayer postcard={postcard} />
          </div>

          <div className="flex flex-col lg:sticky lg:top-24 lg:self-start">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">
              {effectTypeLabel(postcard.effectType)}
            </p>
            <h1 className="type-page-title text-foreground mb-4">
              {postcard.title}
            </h1>
            {postcard.shortDescription && (
              <p className="text-muted-foreground leading-relaxed mb-6">
                {postcard.shortDescription}
              </p>
            )}
            {placeLabel && (
              <p className="text-sm text-muted-foreground mb-6 flex items-center gap-2">
                <MapPin size={14} className="text-baikal shrink-0" />
                {placeLabel}
              </p>
            )}

            <dl className="grid sm:grid-cols-2 gap-4 text-sm mb-8 border-t border-border pt-6">
              {postcard.authorName && (
                <>
                  <dt className="text-muted-foreground">Автор</dt>
                  <dd>{postcard.authorName}</dd>
                </>
              )}
              {postcard.sourceName && (
                <>
                  <dt className="text-muted-foreground">Источник</dt>
                  <dd>{postcard.sourceName}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Права</dt>
              <dd>{PHOTO_RIGHTS_LABELS[postcard.rightsType] ?? postcard.rightsType}</dd>
            </dl>

            {postcard.fullDescription != null && (
              <div className="mb-10 prose prose-sm prose-neutral max-w-none text-foreground">
                <LexicalContent data={postcard.fullDescription as never} />
              </div>
            )}

            <ArPostcardPreorderForm postcard={postcard} sourceBlock="detail-preorder" />
          </div>
        </div>

        {postcard.relatedRoute && (
          <RelatedRouteBlock
            route={{
              slug: postcard.relatedRoute.slug,
              title: postcard.relatedRoute.title,
            }}
          />
        )}

        {(postcard.relatedMaterial ||
          postcard.relatedPhoto ||
          postcard.relatedProduct) && (
          <div className="mt-12 pt-10 border-t border-border">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">
              Связанные материалы
            </p>
            <RelatedMaterialLinks>
              {postcard.relatedProduct && (
                <RelatedMaterialLink
                  href={`/souvenirs/${postcard.relatedProduct.slug}`}
                >
                  Сувенир: {postcard.relatedProduct.title}
                </RelatedMaterialLink>
              )}
              {postcard.relatedPhoto && (
                <RelatedMaterialLink
                  href={`/explore/photos/${postcard.relatedPhoto.slug}`}
                >
                  Фото: {postcard.relatedPhoto.title}
                </RelatedMaterialLink>
              )}
              {postcard.relatedMaterial && (
                <RelatedMaterialLink
                  href={`/explore/${postcard.relatedMaterial.slug}`}
                >
                  Материал: {postcard.relatedMaterial.title}
                </RelatedMaterialLink>
              )}
              {postcard.relatedRoute && (
                <RelatedMaterialLink
                  href={`/map/${postcard.relatedRoute.slug}`}
                >
                  Маршрут: {postcard.relatedRoute.title}
                </RelatedMaterialLink>
              )}
            </RelatedMaterialLinks>
          </div>
        )}

        <div id="postcard-question" className="mt-16 pt-10 border-t border-border scroll-mt-24">
          <h2 className="text-lg font-medium mb-4"><ManagedText field="postcards_slug_01" /></h2>
          <ArPostcardPreorderForm
            postcard={postcard}
            sourceType="ar_postcard_question"
            sourceBlock="detail-question"
          />
        </div>

      </div>

      <ContactCtaSection
        variant="ar_postcard"
        sourceType="ar_postcard"
        sourceSlug={postcard.slug}
        sourceTitle={postcard.title}
        sourceId={postcard.id}
        sourceBlock="ar-detail"
        formId="postcard-question"
        arPostcardContext={{
          id: postcard.id,
          slug: postcard.slug,
          title: postcard.title,
        }}
        messengersOnly
      />
    </article></PublicPageFrame>
  );
}
