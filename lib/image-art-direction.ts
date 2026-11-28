import type { CSSProperties } from "react";
import artDirection from "@/docs/owner-content/licensed-city-media/art-direction.json";

export type ResponsiveImagePosition = {
  desktop: string;
  mobile: string;
};

export function getPhotoArtPosition(photoId?: string | null): ResponsiveImagePosition | undefined {
  if (!photoId) return undefined;
  if (artDirection.hero.photoId === photoId) {
    return { desktop: artDirection.hero.desktopCrop, mobile: artDirection.hero.mobileCrop };
  }
  const cover = artDirection.excursionCovers.find((item) => item.photoId === photoId);
  return cover ? { desktop: cover.desktopCrop, mobile: cover.mobileCrop } : undefined;
}

export function getExcursionCoverPosition(slug: string): ResponsiveImagePosition | undefined {
  const cover = artDirection.excursionCovers.find((item) => item.slug === slug);
  return cover ? { desktop: cover.desktopCrop, mobile: cover.mobileCrop } : undefined;
}

export function imagePositionStyle(position?: ResponsiveImagePosition): CSSProperties | undefined {
  if (!position) return undefined;
  return {
    "--image-position-mobile": position.mobile,
    "--image-position-desktop": position.desktop,
  } as CSSProperties;
}
