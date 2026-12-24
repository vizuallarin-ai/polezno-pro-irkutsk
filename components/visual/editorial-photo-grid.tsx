import Link from "next/link";
import type { PublicPhoto } from "@/types/photos";
import { CityImage } from "./city-image";
import { cn } from "@/lib/utils";
import { getPhotoArtPosition } from "@/lib/image-art-direction";
import { getPhotoArtifactAttribution } from "@/lib/photo-artifact-attribution";
import { getPhotoLicenseHref } from "@/lib/photo-license";

interface EditorialPhotoGridProps {
  photos: PublicPhoto[];
  className?: string;
  columns?: 2 | 3 | 4;
  /** How many leading images get `priority` (0 for below-fold previews). */
  priorityCount?: number;
  homeComposition?: boolean;
  /** Fallback media may not have a published detail page. */
  linkPhotos?: boolean;
}

export function EditorialPhotoGrid({
  photos,
  className,
  columns = 4,
  priorityCount = 0,
  homeComposition = false,
  linkPhotos = true,
}: EditorialPhotoGridProps) {
  if (photos.length === 0) return null;

  const gridCols = {
    2: "grid-cols-2",
    3: "grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-2 lg:grid-cols-4",
  };

  const renderPhoto = (photo: PublicPhoto, index: number) => {
    const media = (
      <CityImage
        src={photo.editorialCrop && photo.originalImageUrl ? photo.originalImageUrl : homeComposition && index === 0 ? photo.imageUrl : photo.thumbnailUrl}
        editorialCrop={photo.editorialCrop}
        alt={photo.imageAlt}
        aspectRatio="4/3"
        sizes={
          homeComposition
            ? (index === 0 ? "(max-width: 600px) 100vw, 50vw" : "(max-width: 600px) 50vw, 25vw")
            : columns === 4
            ? "(max-width: 1024px) 50vw, 25vw"
            : "(max-width: 768px) 50vw, 33vw"
        }
        priority={index < priorityCount}
        rounded
        className="border border-border city-card"
        imageClassName="transition-transform duration-300 group-hover:scale-[1.02]"
        caption={homeComposition ? undefined : photo.title}
        year={homeComposition ? undefined : photo.year ?? photo.period}
        place={homeComposition ? undefined : photo.place ?? photo.street}
        credit={photo.authorName}
        creditLinked={linkPhotos}
        creditHref={photo.sourceUrl}
        sourceLabel={photo.sourceName}
        licenseText={photo.licenseText}
        licenseHref={getPhotoLicenseHref(photo.licenseText)}
        creditModification={getPhotoArtifactAttribution(photo.slug)?.modificationNote}
        creditPhotoTitle={getPhotoArtifactAttribution(photo.slug)?.sourceTitle || photo.title}
        objectPosition={getPhotoArtPosition(photo.slug)}
      />
    );
    return linkPhotos ? (
      <Link key={photo.id} href={`/explore/photos/${photo.slug}`} className="sh-gallery-tile group img-reveal"
        aria-label={homeComposition ? [photo.title, photo.authorName && `Фото: ${photo.authorName}`, "Открыть фотографию"].filter(Boolean).join(". ") : undefined}>
        {media}
      </Link>
    ) : <div key={photo.id} className="sh-gallery-static">{media}</div>;
  };

  const imageGrid = (
    <div className={cn("grid gap-4", gridCols[columns], className)}>
      {homeComposition && photos.length >= 5 ? <>
        {renderPhoto(photos[0], 0)}
        <div className="sh-home-gallery-secondary">
          {photos.slice(1, 5).map((photo, index) => renderPhoto(photo, index + 1))}
        </div>
      </> : photos.map(renderPhoto)}
    </div>
  );

  if (!homeComposition) return imageGrid;
  return <>
    {imageGrid}
    {photos.some(p => p.sourceName || p.sourceUrl || p.licenseText) && (
      <details className="sh-home-gallery-rights">
        <summary>Источники и лицензии фотографий</summary>
        <ol className="sh-home-gallery-attributions">
          {photos.slice(0, 5).map((p, index) => {
            const licenseUrl = getPhotoLicenseHref(p.licenseText);
            return <li key={p.id}>
              <strong>{index + 1}. {linkPhotos ? <Link href={`/explore/photos/${p.slug}`}>{p.title}</Link> : p.title}</strong>
              {p.authorName && <span>Фото: {p.authorName}</span>}
              {(p.sourceName || p.sourceUrl) && <span>Источник: {p.sourceUrl ? <a href={p.sourceUrl} target="_blank" rel="noreferrer">{p.sourceName || "Оригинал"}</a> : p.sourceName}</span>}
              {getPhotoArtifactAttribution(p.slug)?.modificationNote && <span>Изменения: {getPhotoArtifactAttribution(p.slug)?.modificationNote}</span>}
              {p.licenseText && <span>Лицензия: {licenseUrl ? <a href={licenseUrl} target="_blank" rel="license noreferrer">{p.licenseText}</a> : p.licenseText}</span>}
            </li>;
          })}
        </ol>
      </details>
    )}
  </>;
}
