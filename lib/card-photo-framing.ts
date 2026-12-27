import type {PhotoDoc} from "./photo-adapter";
import {catalogCardImageUrl} from "./catalog-card-media";
import {classifyMediaPath} from "./media-file-barrier";
import {publicMediaSignal} from "./search/media";
import {getPhotoLicenseHref} from "./photo-license";
import {publicMediaCreditUrl} from "./public-media-credit";

/** Raw, admitted native photo identity, never an inferred PublicPhoto default. */
export function exactNativeCardPhoto(doc:PhotoDoc,mediaId:number,mediaUrl:string):boolean {
 const raw=doc.image,media=publicMediaSignal(raw),url=catalogCardImageUrl(mediaUrl);
 if(!media||media.id!==mediaId||!Number.isSafeInteger(mediaId)||mediaId<=0||!url||catalogCardImageUrl(media.url)!==url||!media.filename)return false;
 const path=classifyMediaPath(url);
 return path.kind==="managed"&&path.filename===media.filename;
}
/** Permission and type must be explicit on the raw record for the exact media.
 * Historic credit/display is independent of permission for new framing. */
export function allowsNativeCardCover(doc:PhotoDoc,mediaId:number,mediaUrl:string):boolean {
 if(doc.status!=="published"||doc.moderationStatus!=="approved"||doc.permissionConfirmed!==true||!exactNativeCardPhoto(doc,mediaId,mediaUrl))return false;
 if(doc.rightsType==="own_photo")return true;
 if(doc.rightsType==="public_domain")return Boolean(publicMediaCreditUrl(doc.sourceUrl));
 if(doc.rightsType!=="licensed"||!doc.authorName?.trim()||!publicMediaCreditUrl(doc.sourceUrl))return false;
 const license=doc.licenseText?.trim()||"";
 return !/\bND\b|NoDerivatives/iu.test(license)&&/^CC BY(?:-SA)? (?:4\.0|2\.0)(?:\s|$)/u.test(license)&&Boolean(getPhotoLicenseHref(license));
}
