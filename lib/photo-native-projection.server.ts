// Server-side only: native identity and raw import manifest never enter the client adapter.
import { getBoundPhotoArtifactAttribution } from "@/lib/photo-artifact-attribution";
import { classifyMediaPath } from "@/lib/media-file-barrier";
import { publicMediaSignal } from "@/lib/search/media";
import { photoDocToPublicPhoto, type PhotoDoc } from "@/lib/photo-adapter";
import type { PublicPhoto } from "@/types/photos";

/** Manifest metadata belongs to the reviewed imported file, never to the slug alone.
 * Do not pass raw native Media identity into the public DTO. Native rights remain
 * authoritative even if no matching artifact enrichment exists. */
function boundArtifactForPublicPhoto(doc: PhotoDoc): PublicPhoto["artifactAttribution"] {
  const image = doc.image;
  if (doc.status !== "published" || doc.moderationStatus !== "approved" ||
      doc.permissionConfirmed !== true || doc.rightsType !== "licensed" ||
      !image || typeof image !== "object" || !publicMediaSignal(image) || !image.filename || !image.url) return;
  const path = classifyMediaPath(image.url);
  if (path.kind !== "managed" || path.filename !== image.filename) return;
  // Native derivative names must still be tied to the same original filename.
  const dot = image.filename.lastIndexOf(".");
  if (dot <= 0) return;
  const stem = image.filename.slice(0, dot), ext = image.filename.slice(dot);
  for (const candidate of Object.values(image.sizes ?? {})) {
    if (!candidate?.url) continue;
    const variant = classifyMediaPath(candidate.url);
    if (variant.kind !== "managed") return;
    if (variant.filename !== image.filename) {
      if (!variant.filename.startsWith(stem + "-") || !variant.filename.endsWith(ext)) return;
      if (!/^\d+x\d+$/.test(variant.filename.slice(stem.length + 1, -ext.length))) return;
    }
  }
  return getBoundPhotoArtifactAttribution({slug:doc.slug,filename:image.filename,ownerMediaId:image.ownerMediaId,
    author:doc.authorName,sourceUrl:doc.sourceUrl,license:doc.licenseText});
}

export function projectNativePhoto(doc: PhotoDoc): PublicPhoto {
  return photoDocToPublicPhoto(doc, boundArtifactForPublicPhoto);
}
