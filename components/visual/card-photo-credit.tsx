import {PhotoCredit} from "@/components/visual/photo-credit";
import {getPhotoByMediaId} from "@/lib/photos";
import {catalogCardImageUrl} from "@/lib/catalog-card-media";
import {getPhotoLicenseHref} from "@/lib/photo-license";
import {publicMediaCreditUrl} from "@/lib/public-media-credit";
import type {EditorialCardMedia} from "./editorial-card";
import type {PublicPhoto} from "@/types/photos";

type BoundArtifact = {sourceTitle?:string;modificationNote?:string};
/** The photo-rights candidate supplies artifactAttribution already bound to
 * the actual native photo/file. Never reconstruct it from a reused slug. */
type BoundPhoto = PublicPhoto & {artifactAttribution?:BoundArtifact};
export function cardPhotoMatchesMedia(media:EditorialCardMedia|undefined,photo:PublicPhoto|null|undefined):photo is BoundPhoto {
 const id=media?.id,url=catalogCardImageUrl(media?.url);
 return typeof id==="number"&&Number.isSafeInteger(id)&&id>0&&Boolean(url&&photo&&catalogCardImageUrl(photo.originalImageUrl)===url);
}
export async function getBoundCardPhoto(media?:EditorialCardMedia):Promise<BoundPhoto|null> {
 const id=media?.id;
 if(typeof id!=="number"||!Number.isSafeInteger(id)||id<=0||!media)return null;
 const url=catalogCardImageUrl(media.url);if(!url)return null;
 const photo=await getPhotoByMediaId(String(id));
 return cardPhotoMatchesMedia(media,photo)?photo:null;
}
/** New visual framing must not quietly assume unknown/limited rights. Native
 * explicit contain/cover is still respected independently by EditorialCard. */
export function preserveCardPhotoFraming(photo:BoundPhoto|null,media:EditorialCardMedia):boolean {
 if(!photo)return media.id!=null; // managed media without a verified photo rights record
 if(photo.rightsType==="public_domain"||photo.rightsType==="own_photo")return false;
 if(photo.rightsType!=="licensed")return true;
 const license=photo.licenseText||"";
 // Only existing explicitly recognized non-ND license forms may default to cover.
 return /\bND\b|NoDerivatives/iu.test(license)||!/^CC BY(?:-SA)? (?:4\.0|2\.0)(?:\s|$)/u.test(license)||!getPhotoLicenseHref(license);
}
export function mergeCardCaptions(a?:string|null,b?:string|null):string|undefined {
 const captions=[a,b].filter((v):v is string=>typeof v==="string"&&Boolean(v.trim()));
 return [...new Set(captions)].join(" · ")||undefined;
}
export function CardPhotoCredit({photo,media}:{photo:BoundPhoto;media:EditorialCardMedia}) {
 const license=photo.rightsType==="licensed"?photo.licenseText:undefined;
 const attribution=photo.artifactAttribution;
 return <PhotoCredit className="min-h-[44px] max-w-full" author={photo.authorName} sourceLabel={photo.sourceName}
   sourceUrl={publicMediaCreditUrl(photo.sourceUrl)} license={license} licenseUrl={getPhotoLicenseHref(license)}
   reviewedOwnerPhoto={photo.reviewedOwnerPhotoId?{assetId:photo.reviewedOwnerPhotoId,imageSrc:media.url}:undefined}
   photoTitle={attribution?.sourceTitle||photo.title} modification={attribution?.modificationNote}/>;
}
