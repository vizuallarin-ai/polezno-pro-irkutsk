// Dec 26, 2026 presentation decision applies only to the selected, permission-confirmed
// owner assets from docs/owner-content/owner-requirements-20261213/photo-selection.json.
// No local source paths or private provenance are included in this public-safe table.
const REVIEWED_ASSETS: Readonly<Record<string, { filename: string; author: string; source: string }>> = {
  "owner-req-city-angara-bridge": {
    "filename": "irkutsk-angara-bridge-ilya-kiselev.webp",
    "author": "Илья Киселёв",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-city-angara-waterfront": {
    "filename": "irkutsk-angara-waterfront-ilya-kiselev.webp",
    "author": "Илья Киселёв",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-city-neoclassical-facade": {
    "filename": "irkutsk-classical-facade-ilya-kiselev.webp",
    "author": "Илья Киселёв",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-city-wood-carving": {
    "filename": "irkutsk-wood-carving-detail-ilya-kiselev.webp",
    "author": "Илья Киселёв",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-city-ornate-building": {
    "filename": "irkutsk-ornate-building-ilya-kiselev.webp",
    "author": "Илья Киселёв",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-wooden-street": {
    "filename": "irkutsk-alena-wooden-street-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-carved-entry": {
    "filename": "irkutsk-alena-carved-entry-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-doorway": {
    "filename": "irkutsk-alena-doorway-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-green-portrait": {
    "filename": "irkutsk-alena-green-portrait-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-blue-sky": {
    "filename": "irkutsk-alena-blue-sky-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-riverside-portrait": {
    "filename": "irkutsk-alena-riverside-portrait-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-riverside-walk": {
    "filename": "irkutsk-alena-riverside-walk-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  },
  "owner-req-alena-book-wooden-house": {
    "filename": "irkutsk-alena-book-wooden-house-anna-samoilova.webp",
    "author": "Анна Самойлова",
    "source": "Фотография предоставлена Алёной Ямщиковой"
  }
};

export type ReviewedOwnerPhotoBinding = { assetId: string; imageSrc: string };
export type OwnerPhotoAttribution = {
  sourceLabel?: string;
  sourceUrl?: string;
  licenseText?: string;
  reviewedOwnerPhotoId?: string;
};

type MediaIdentity = { ownerMediaId?: unknown; filename?: unknown; visibility?: unknown; url?: unknown };
type PhotoIdentity = {
  slug?: unknown; status?: unknown; moderationStatus?: unknown; permissionConfirmed?: unknown;
  rightsType?: unknown; authorName?: unknown; sourceName?: unknown; licenseText?: unknown;
  image?: unknown;
};
function absent(value: unknown): boolean { return value == null || value === ""; }
function assetFor(id: unknown) {
  return typeof id === "string" && Object.hasOwn(REVIEWED_ASSETS, id) ? REVIEWED_ASSETS[id] : undefined;
}
function matchesImagePath(filename: string, imageSrc: unknown): boolean {
  if (typeof imageSrc !== "string") return false;
  const stem = filename.slice(0, -5); // approved filenames all end in .webp
  const variants = [filename, ...["400x300", "800x600", "1920x1080"].map(size => `${stem}-${size}.webp`)];
  return variants.some(name => imageSrc === `/media/${name}` || imageSrc === `/api/media/file/${name}`);
}

/** Derived only from a real published native photo+media record, never from names or a fallback file. */
export function reviewedOwnerPhotoInfoId(photo: PhotoIdentity): string | undefined {
  const asset = assetFor(photo.slug);
  if (!asset || typeof photo.slug !== "string" || photo.status !== "published" || photo.moderationStatus !== "approved"
      || photo.permissionConfirmed !== true || photo.rightsType !== "user_permission" || !absent(photo.licenseText)
      || photo.authorName !== asset.author || photo.sourceName !== asset.source) return undefined;
  if (!photo.image || typeof photo.image !== "object") return undefined;
  const media = photo.image as MediaIdentity;
  if (media.ownerMediaId !== photo.slug || media.filename !== asset.filename || media.visibility !== "public"
      || !matchesImagePath(asset.filename, media.url)) return undefined;
  return photo.slug;
}

/** The actual displayed image and its public credit must still match that derived grant. */
export function usesReviewedOwnerInfoOnly(binding: ReviewedOwnerPhotoBinding | undefined, credit: {
  author?: string | null; sourceLabel?: string | null; license?: string | null; licenseUrl?: string | null;
}): boolean {
  const asset = assetFor(binding?.assetId);
  return !!asset && !!binding && matchesImagePath(asset.filename, binding.imageSrc)
    && credit.author === asset.author && credit.sourceLabel === asset.source
    && absent(credit.license) && absent(credit.licenseUrl);
}
