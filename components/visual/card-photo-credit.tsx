import {PhotoCredit} from "@/components/visual/photo-credit";
import {getCardPhotoByMediaId} from "@/lib/photos";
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
/** The binding never leaves the server renderer and has no raw record fields. */
export type BoundCardPhoto={photo:BoundPhoto;canCover:boolean;mediaId:number;mediaUrl:string};
export async function getBoundCardPhoto(media?:EditorialCardMedia):Promise<BoundCardPhoto|null> {
 const id=media?.id;
 if(typeof id!=="number"||!Number.isSafeInteger(id)||id<=0||!media)return null;
 const url=catalogCardImageUrl(media.url);if(!url)return null;
 const result=await getCardPhotoByMediaId(id,url);
 return result&&cardPhotoMatchesMedia(media,result.photo)?{...result,mediaId:id,mediaUrl:url}:null;
}
/** Never derive crop permission from the display DTO's legacy/default values. */
export function preserveCardPhotoFraming(binding:BoundCardPhoto|null,media:EditorialCardMedia):boolean {
 return !(binding?.canCover===true&&binding.mediaId===media.id&&binding.mediaUrl===catalogCardImageUrl(media.url)&&cardPhotoMatchesMedia(media,binding.photo));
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
