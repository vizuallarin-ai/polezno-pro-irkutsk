import { editorialCropProps, type EditorialCrop } from "@/lib/editorial-crop";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { imagePositionStyle, type ResponsiveImagePosition } from "@/lib/image-art-direction";
import { PhotoCredit } from "./photo-credit";
import { CityImagePlaceholder } from "./city-image-placeholder";

export type CityImageAspectRatio =
  | "16/10"
  | "4/3"
  | "3/4"
  | "16/9"
  | "video"
  | "square"
  | "auto";

const ASPECT_CLASSES: Record<CityImageAspectRatio, string> = {
  "16/10": "aspect-[16/10]",
  "4/3": "aspect-[4/3]",
  "3/4": "aspect-[3/4]",
  "16/9": "aspect-[16/9]",
  video: "aspect-video",
  square: "aspect-square",
  auto: "",
};

export type CityImageProps = {
  src?: string | null;
  alt: string;
  caption?: string;
  credit?: string;
  creditHref?: string;
  licenseText?: string;
  licenseHref?: string;
  sourceLabel?: string;
  creditLinked?: boolean;
  creditModification?: string;
  creditPhotoTitle?: string;
  reviewedOwnerPhotoId?: string;
  preserveCaption?: boolean;
  year?: string | number;
  place?: string;
  aspectRatio?: CityImageAspectRatio;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
  captionClassName?: string;
  captionBelow?: boolean;
  showPlaceholder?: boolean;
  rounded?: boolean;
  overlay?: boolean;
  fill?: boolean;
  width?: number;
  height?: number;
  objectPosition?: ResponsiveImagePosition;
  editorialCrop?: EditorialCrop;
};

function formatMetaLine(
  year?: string | number,
  place?: string
): string | undefined {
  const parts: string[] = [];
  if (year) parts.push(String(year));
  if (place) parts.push(place);
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

export function CityImage({
  src,
  alt,
  caption,
  credit,
  creditHref,
  licenseText,
  licenseHref,
  sourceLabel,
  creditLinked = false,
  creditModification,
  creditPhotoTitle,
  reviewedOwnerPhotoId,
  preserveCaption = false,
  year,
  place,
  aspectRatio = "16/10",
  sizes = "(max-width: 768px) 100vw, 50vw",
  priority = false,
  className,
  imageClassName,
  captionClassName,
  captionBelow = false,
  showPlaceholder = true,
  rounded = false,
  overlay = false,
  fill = true,
  width,
  height,
  objectPosition,
  editorialCrop,
}: CityImageProps) {
  const hasImage = Boolean(src);
  const metaLine = formatMetaLine(year, place);
  const hasCredit = Boolean(credit || sourceLabel || licenseText);
  const hasCaptionBlock = Boolean(caption || metaLine || (preserveCaption && hasCredit));
  const compactCredit = !preserveCaption && hasCredit ? <div className="photo-credit-overlay"><PhotoCredit author={credit} sourceLabel={sourceLabel} sourceUrl={creditHref}
    license={licenseText} licenseUrl={licenseHref} photoTitle={creditPhotoTitle || caption}
    reviewedOwnerPhoto={reviewedOwnerPhotoId && src ? {assetId: reviewedOwnerPhotoId, imageSrc: src} : undefined}
    modification={creditModification || (licenseText ? "Изображение кадрировано для отображения на сайте." : undefined)} linked={creditLinked} /></div> : null;

  const separateCaption = captionBelow && hasCaptionBlock && !overlay;
  const mediaClassName = cn(
    "relative overflow-hidden",
    ASPECT_CLASSES[aspectRatio],
    rounded && (separateCaption ? "rounded-[var(--sh-radius-card-a)]" : "rounded-[var(--radius-card)]"),
  );
  const media = (
    <>
      {hasImage ? (
        <Image
          src={src!}
          alt={alt}
          fill={fill && !width}
          width={width}
          height={height}
          sizes={sizes}
          priority={priority}
          className={cn(
            "object-cover",
            fill && "absolute inset-0 h-full w-full",
            objectPosition && "image-art-crop",
            imageClassName
          )}
          style={imagePositionStyle(objectPosition)}
          {...editorialCropProps(editorialCrop)}
        />
      ) : showPlaceholder ? (
        <CityImagePlaceholder place={place} />
      ) : null}

      {overlay && hasImage && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "var(--image-overlay-soft)" }}
          aria-hidden
        />
      )}
    </>
  );

  return (
    <figure className={cn(!separateCaption && mediaClassName, className)}>
      {separateCaption ? <div className={mediaClassName}>{media}{compactCredit}</div> : <>{media}{compactCredit}</>}

      {hasCaptionBlock && (
        <figcaption
          className={cn(
            overlay
              ? "absolute bottom-0 left-0 right-0 z-10 px-4 py-3 text-primary-foreground"
              : "mt-2 space-y-0.5",
            captionClassName
          )}
        >
          {caption && (
            <p
              className={cn(
                "text-sm leading-snug",
                overlay ? "text-primary-foreground/95" : "text-foreground"
              )}
            >
              {caption}
            </p>
          )}
          {metaLine && (
            <p
              className={cn(
                "text-xs",
                overlay
                  ? "text-primary-foreground/70"
                  : "text-muted-foreground"
              )}
            >
              {metaLine}
            </p>
          )}
          {preserveCaption && hasCredit && (
            <p
              className={cn(
                "text-[11px]",
                overlay
                  ? "text-primary-foreground/60"
                  : "text-muted-foreground"
              )}
            >
              {credit && (creditHref ? <a href={creditHref} target="_blank" rel="noreferrer" className="underline underline-offset-2">{credit}</a> : credit)}
              {sourceLabel && <>{credit ? " · " : ""}{sourceLabel}</>}
              {licenseText && <>{credit || sourceLabel ? " · " : ""}{licenseHref ? <a href={licenseHref} target="_blank" rel="license noreferrer" className="underline underline-offset-2">{licenseText}</a> : licenseText}</>}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
}

/** Alias for editorial contexts. */
export const EditorialImage = CityImage;
