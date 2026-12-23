import Link from "next/link";
import type { PublicPhoto } from "@/types/photos";
import { CityImage } from "./city-image";
import { cn } from "@/lib/utils";
import { getPhotoArtPosition } from "@/lib/image-art-direction";
import { getPhotoLicenseHref } from "@/lib/photo-license";

interface EditorialPhotoGridProps {
  photos: PublicPhoto[];
  className?: string;
  columns?: 2 | 3 | 4;
  /** How many leading images get `priority` (0 for below-fold previews). */
  priorityCount?: number;
  homeComposition?: boolean;
}

export function EditorialPhotoGrid({
  photos,
  className,
  columns = 4,
  priorityCount = 0,
  homeComposition = false,
}: EditorialPhotoGridProps) {
  if (photos.length === 0) return null;

  const gridCols = {
    2: "grid-cols-2",
    3: "grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-2 lg:grid-cols-4",
  };

  const renderPhoto = (photo: PublicPhoto, index: number) => (
        <Link
          key={photo.id}
          href={`/explore/photos/${photo.slug}`}
          className="group img-reveal"
          aria-label={homeComposition ? `${photo.title}. Открыть фотографию` : undefined}
        >
          <CityImage
            src={photo.thumbnailUrl}
            alt={photo.imageAlt}
            aspectRatio="4/3"
            sizes={
              columns === 4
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
            credit={homeComposition ? undefined : photo.authorName}
            sourceLabel={homeComposition ? undefined : photo.rightsType === "licensed" ? photo.licenseText : undefined}
            objectPosition={getPhotoArtPosition(photo.slug)}
          />
        </Link>
  );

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
    <ul className="sh-home-gallery-attributions" aria-label="Авторство и условия использования фотографий">
      {photos.slice(0, 5).map((photo) => <li key={photo.id}>
        <Link className="sh-home-gallery-attribution-title" href={`/explore/photos/${photo.slug}`}>{photo.title}</Link>
        <span>{photo.authorName ? <>Фото: {photo.sourceUrl ? <a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.authorName}</a> : photo.authorName}</> : photo.sourceName ? <>Источник: {photo.sourceName}</> : "Авторство не указано"}</span>
        {photo.authorName && photo.sourceName && <span>Источник: {photo.sourceUrl ? <a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.sourceName}</a> : photo.sourceName}</span>}
        {photo.rightsType === "licensed" && photo.licenseText && <span>Лицензия: {getPhotoLicenseHref(photo.licenseText) ? <a href={getPhotoLicenseHref(photo.licenseText)} target="_blank" rel="license noreferrer">{photo.licenseText}</a> : photo.licenseText}</span>}
      </li>)}
    </ul>
  </>;
}
