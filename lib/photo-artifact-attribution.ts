import cityMediaManifest from "@/docs/owner-content/licensed-city-media/manifest.json";
import {publicMediaCreditUrl} from "@/lib/public-media-credit";
import {getPhotoLicenseHref} from "@/lib/photo-license";

type CityMediaEntry = (typeof cityMediaManifest.photos)[number];

/** Visitor-facing adaptation note for approved licensed city photographs. */
export function getPhotoArtifactAttribution(slug: string): { sourceTitle?: string; modificationNote?: string } | undefined {
  const entry = cityMediaManifest.photos.find(
    (photo: CityMediaEntry) => photo.id === slug,
  );
  if (!entry) return undefined;
  return { sourceTitle: entry.sourceTitle, modificationNote: entry.modification };
}

/** Daily cover enrichment requires the exact native imported media identity and rights.
 * Existing slug-only consumers are intentionally unchanged by this candidate. */
export function getBoundPhotoArtifactAttribution(input:{slug:string;filename:string;ownerMediaId?:string;sourceUrl?:string;author?:string;license?:string}){
 const entry=cityMediaManifest.photos.find(photo=>photo.id===input.slug);
 if(!entry||entry.filename!==input.filename||input.ownerMediaId!==entry.id||!input.author||entry.author!==input.author.trim())return;
 const source=publicMediaCreditUrl(input.sourceUrl),expected=publicMediaCreditUrl(entry.sourcePage);
 const licenseUrl=getPhotoLicenseHref(input.license),expectedLicense=entry.licenseUrl??cityMediaManifest.licenseUrl;
 if(!source||source!==expected||!licenseUrl||licenseUrl!==expectedLicense)return;
 return {sourceTitle:entry.sourceTitle,modificationNote:entry.modification};
}
