"use client";

import Link from "next/link";
import { PHOTO_TYPE_BADGE } from "@/lib/photo-constants";
import { formatPhotoPlaceLabel, formatPhotoYearLabel } from "@/lib/photo-adapter";
import { PHOTO_CATEGORY_LABELS } from "@/lib/content-labels";
import type { PublicPhoto } from "@/types/photos";
import { CityImage } from "@/components/visual/city-image";
import { cn } from "@/lib/utils";

interface PhotoCardProps {
  photo: PublicPhoto;
  className?: string;
  priority?: boolean;
}

export function PhotoCard({ photo, className, priority }: PhotoCardProps) {
  const yearLabel = formatPhotoYearLabel(photo);
  const placeLabel = formatPhotoPlaceLabel(photo);

  return (
    <article
      className={cn(
        "sh-archive-photo group",
        className
      )}
    >
      <Link
        href={`/explore/photos/${photo.slug}`}
        className="block"
      >
        <div className="relative">
          <CityImage
            src={(photo.editorialCrop || photo.category === "people") && photo.originalImageUrl ? photo.originalImageUrl : photo.thumbnailUrl}
            editorialCrop={photo.editorialCrop}
            alt={photo.imageAlt}
            aspectRatio="4/3"
            objectPosition={photo.category === "people" ? {desktop:"50% 30%",mobile:"50% 30%"} : undefined}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            priority={priority}
            rounded
            className="border border-border city-card"
            imageClassName="motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.02]"
          />
          <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-2">
            <span className="sh-archive-photo-tag bg-background/90 backdrop-blur px-2 py-1 text-[10px] uppercase tracking-wide">
              {PHOTO_TYPE_BADGE[photo.photoType] ?? "Фото"}
            </span>
          </div>
        </div>
        <div className="p-4 space-y-2">
          <h3 className="text-sm font-medium leading-snug line-clamp-2">
            {photo.title}
          </h3>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {yearLabel ? <span>{yearLabel}</span> : null}
            {placeLabel ? <span className="line-clamp-1">{placeLabel}</span> : null}
          </div>
          {photo.authorName ? (
            <p className="text-[11px] text-muted-foreground">
              Автор: {photo.authorName}
            </p>
          ) : null}
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {PHOTO_CATEGORY_LABELS[photo.category]}
          </p>
        </div>
      </Link>
    </article>
  );
}
