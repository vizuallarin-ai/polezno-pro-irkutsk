import { ManagedText } from "@/components/cms/managed-text";
import { PhotoCredit } from "@/components/visual/photo-credit";
import Image from "next/image";
import Link from "next/link";
import { RelatedMaterialLink, RelatedMaterialLinks } from "@/components/design-system/related-material-links";
import { ArrowRight } from "lucide-react";
import {
  formatPhotoPlaceLabel,
  formatPhotoYearLabel,
} from "@/lib/photo-adapter";
import {
  PHOTO_CATEGORY_LABELS,
  PHOTO_RIGHTS_LABELS,
} from "@/lib/content-labels";
import { PHOTO_TYPE_BADGE } from "@/lib/photo-constants";
import type { PublicPhoto } from "@/types/photos";
import { BeforeAfterPhotoBlock } from "./before-after-photo-block";
import { PhotoCard } from "./photo-card";
import { SouvenirsCtaLink } from "@/components/souvenirs/related-souvenirs-block";
import { RelatedArPostcardBlock } from "@/components/ar-postcards/related-ar-postcard-block";
import type { PublicArPostcard } from "@/types/ar-postcards";
import { buildContactHref } from "@/lib/cta-constants";
import { getPhotoLicenseHref } from "@/lib/photo-license";

interface PhotoDetailClientProps {
  photo: PublicPhoto;
  similar: PublicPhoto[];
  arPostcard?: PublicArPostcard | null;
  artifactAttribution?: { sourceTitle?: string; modificationNote?: string };
  /** Native date, or null for a verified legacy photo with no publication date.
   * Omit for the canonical website detail; navigation stays in its own scope. */
  travelerDay?: string|null;
}

export function PhotoDetailClient({ photo, similar, arPostcard, artifactAttribution, travelerDay }: PhotoDetailClientProps) {
  const travelerMode=travelerDay!==undefined;
  const relatedRoute = photo.relatedRoutes[0];
  const photoYearLabel = formatPhotoYearLabel(photo);

  return (
    <article>
      <section className={travelerMode?"border-b border-border bg-background":"border-b border-border bg-background pt-24 lg:pt-28"}>
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-8 lg:py-12">
          {travelerMode?<nav className="flex flex-wrap gap-3 mb-6" aria-label="Фотоархив">
            <Link href="/my/updates?type=photos" className="sh-button sh-button--secondary" prefetch={false}>К подборкам</Link>
            {travelerDay&&<Link href={"/my/photos?publishedDay="+encodeURIComponent(travelerDay)} className="sh-button sh-button--secondary" prefetch={false}>К фотографиям за эту дату</Link>}
          </nav>:<nav className="text-sm text-muted-foreground mb-6" aria-label="Хлебные крошки">
            <ol className="flex flex-wrap gap-2">
              <li>
                <Link href="/" className="hover:text-foreground">
                  Главная
                </Link>
              </li>
              <li aria-hidden>→</li>
              <li>
                <Link href="/explore" className="hover:text-foreground">
                  Исследовать
                </Link>
              </li>
              <li aria-hidden>→</li>
              <li>
                <Link href="/explore/photos" className="hover:text-foreground">
                  Фото Иркутска
                </Link>
              </li>
              <li aria-hidden>→</li>
              <li className="text-foreground">{photo.title}</li>
            </ol>
          </nav>}

          <h1 className="text-2xl lg:text-3xl font-medium mb-6 max-w-3xl">
            {photo.title}
          </h1>

          {!travelerMode&&photo.pairedPhoto ? (
            <BeforeAfterPhotoBlock photo={photo} paired={photo.pairedPhoto} />
          ) : (
            <div className="e5-photo-viewer relative bg-muted overflow-hidden border border-border rounded-[var(--sh-radius-media)]">
              <Image
                src={photo.originalImageUrl || photo.imageUrl}
                alt={photo.imageAlt}
                fill
                className="object-contain"
                sizes="(max-width: 1200px) 100vw, 1200px"
                priority
              />
              <PhotoCredit className="photo-credit-overlay" reviewedOwnerPhoto={photo.reviewedOwnerPhotoId ? {assetId: photo.reviewedOwnerPhotoId, imageSrc: photo.originalImageUrl || photo.imageUrl} : undefined} author={photo.authorName} sourceLabel={photo.sourceName} sourceUrl={photo.sourceUrl}
                license={photo.licenseText} photoTitle={artifactAttribution?.sourceTitle || photo.title} modification={artifactAttribution?.modificationNote} />
            </div>
          )}

          <dl className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            {photoYearLabel ? <Meta label="Год / период" value={photoYearLabel} /> : null}
            <Meta label="Место" value={formatPhotoPlaceLabel(photo) || "-"} />
            <Meta label="Категория" value={PHOTO_CATEGORY_LABELS[photo.category]} />
            <Meta label="Тип" value={PHOTO_TYPE_BADGE[photo.photoType] ?? "-"} />
            <Meta label="Автор" value={photo.authorName || "-"} />
            <Meta label="Источник" value={photo.sourceName || "-"} />
            <Meta label="Права" value={PHOTO_RIGHTS_LABELS[photo.rightsType] ?? "-"} />
          </dl>

          {(photo.sourceUrl || photo.licenseText || artifactAttribution?.modificationNote) && <details className="mt-5 text-sm text-muted-foreground"><summary className="sh-button sh-button--secondary min-h-11 cursor-pointer">Источник и лицензия фотографии</summary>
            {(photo.sourceUrl || photo.licenseText) && <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              {photo.sourceUrl && <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{artifactAttribution?.sourceTitle ? `Исходное изображение: ${artifactAttribution.sourceTitle}` : travelerMode?"Страница оригинала":"Страница оригинала на Wikimedia Commons"}{travelerMode?" (внешний сайт)":null}</a>}
              {photo.licenseText && (getPhotoLicenseHref(photo.licenseText) ? <a href={getPhotoLicenseHref(photo.licenseText)} target="_blank" rel="license noreferrer" className="underline underline-offset-2">{photo.licenseText}{travelerMode?" (внешний сайт)":null}</a> : <span>{photo.licenseText}</span>)}
            </p>}

          {artifactAttribution?.modificationNote ? (
            <section className="mt-5 max-w-3xl border-l-2 border-border pl-4 text-sm text-muted-foreground" aria-label="Сведения об адаптации фотографии">
              <h2 className="mb-1 font-medium text-foreground"><ManagedText field="photos_photodetailcli_01" /></h2>
              <p className="leading-relaxed">{artifactAttribution.modificationNote}</p>
            </section>
          ) : null}</details>}

          {photo.description ? (
            <div className="mt-8 max-w-3xl">
              <h2 className="text-sm uppercase tracking-wide text-muted-foreground mb-3">
                <ManagedText field="photos_photodetailcli_02" />
              </h2>
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                {photo.description}
              </p>
            </div>
          ) : null}

          {!travelerMode&&<div className="mt-8 flex flex-col sm:flex-row gap-3">
            {relatedRoute ? (
              <Link
                href={`/map/${relatedRoute.slug}`}
                className="inline-flex h-11 items-center gap-2 bg-foreground text-primary-foreground px-6 text-sm font-medium hover:bg-foreground/90 transition-colors"
              >
                Увидеть в маршруте
                <ArrowRight size={14} />
              </Link>
            ) : (
              <Link
                href="/map"
                className="inline-flex h-11 items-center gap-2 bg-foreground text-primary-foreground px-6 text-sm font-medium hover:bg-foreground/90 transition-colors"
              >
                Смотреть маршруты
                <ArrowRight size={14} />
              </Link>
            )}
            <Link
              href="/explore/photos/submit"
              className="inline-flex h-11 items-center justify-center rounded-[var(--sh-radius-control)] border border-border px-6 text-sm font-medium hover:bg-muted transition-colors"
            >
              Предложить фото
            </Link>
            <Link
              href={buildContactHref({
                intent: "photo",
                slug: photo.slug,
                sourceBlock: "photo-detail",
              })}
              className="inline-flex h-11 items-center justify-center rounded-[var(--sh-radius-control)] border border-border px-6 text-sm font-medium hover:bg-muted transition-colors"
            >
              Подобрать мне прогулку
            </Link>
          </div>}
        </div>
      </section>

      {!travelerMode&&photo.relatedArticles.length > 0 ? (
        <section className="border-b border-border">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-10">
            <h2 className="text-lg font-medium mb-4"><ManagedText field="photos_photodetailcli_03" /></h2>
            <RelatedMaterialLinks>
              {photo.relatedArticles.map((item) => (
                <RelatedMaterialLink key={item.slug} href={`/explore/${item.slug}`}>{item.title}</RelatedMaterialLink>
              ))}
            </RelatedMaterialLinks>
          </div>
        </section>
      ) : null}

      {!travelerMode&&arPostcard ? (
        <section className="border-b border-border">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-10">
            <RelatedArPostcardBlock postcard={arPostcard} variant="photo" />
          </div>
        </section>
      ) : null}

      {!travelerMode&&<section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-10">
          <SouvenirsCtaLink />
        </div>
      </section>}

      {!travelerMode&&similar.length > 0 ? (
        <section>
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-10 lg:py-14">
            <h2 className="text-lg font-medium mb-6"><ManagedText field="photos_photodetailcli_04" /></h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {similar.map((item) => (
                <PhotoCard key={item.id} photo={item} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground mb-1">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  );
}
