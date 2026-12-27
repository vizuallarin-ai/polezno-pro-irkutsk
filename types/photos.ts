import type { EditorialCrop } from "@/lib/editorial-crop";
export type PhotoCategory =
  | "old-irkutsk"
  | "modern-irkutsk"
  | "streets"
  | "wooden"
  | "yards"
  | "people"
  | "details"
  | "baikal"
  | "winter"
  | "other";

export type PhotoType =
  | "old"
  | "modern"
  | "before_after_pair"
  | "detail"
  | "archive"
  | "user_submitted";

export type PhotoModerationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "needs_review";

export type PhotoRightsType =
  | "own_photo"
  | "user_permission"
  | "public_domain"
  | "licensed"
  | "unknown";

export interface PublicPhoto {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: PhotoCategory;
  photoType: PhotoType;
  year?: number;
  period?: string;
  street?: string;
  place?: string;
  district?: string;
  latitude?: number;
  longitude?: number;
  authorName?: string;
  sourceName?: string;
  sourceUrl?: string;
  isHomeHero?: boolean;
  rightsType: PhotoRightsType;
  /** Derived from a reviewed permission-confirmed native asset only. */
  reviewedOwnerPhotoId?: string;
  licenseText?: string;
  /** Derived only when the exact public native file and native rights match the imported artifact. */
  artifactAttribution?: { sourceTitle?: string; modificationNote?: string };
  imageUrl: string;
  originalImageUrl?: string;
  thumbnailUrl: string;
  editorialCrop?: EditorialCrop;
  imageWidth?: number;
  imageHeight?: number;
  imageAlt: string;
  beforeAfterCaption?: string;
  pairedPhoto?: PublicPhoto | null;
  pairedPhotoYear?: number;
  publishedAt?: string;
  relatedArticles: Array<{ slug: string; title: string }>;
  relatedRoutes: Array<{ slug: string; title: string }>;
}

export interface PhotoFilters {
  category?: PhotoCategory | "all";
  photoType?: PhotoType | "old" | "modern" | "all";
  year?: number;
  street?: string;
  author?: string;
}
