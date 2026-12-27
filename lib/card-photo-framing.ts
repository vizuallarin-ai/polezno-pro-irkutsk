import type {PhotoDoc} from "./photo-adapter";
import {catalogCardImageUrl} from "./catalog-card-media";
import {classifyMediaPath} from "./media-file-barrier";
import {publicMediaSignal} from "./search/media";

import {publicMediaCreditUrl} from "./public-media-credit";

/** Raw, admitted native photo identity, never an inferred PublicPhoto default. */
export function exactNativeCardPhoto(doc:PhotoDoc,mediaId:number,mediaUrl:string):boolean {
 const raw=doc.image,media=publicMediaSignal(raw),url=catalogCardImageUrl(mediaUrl);
 if(!media||media.id!==mediaId||!Number.isSafeInteger(mediaId)||mediaId<=0||!url||catalogCardImageUrl(media.url)!==url||!media.filename)return false;
 const path=classifyMediaPath(url);
 return path.kind==="managed"&&path.filename===media.filename;
}
/** Exact recognized labels actually used by the source manifest and their
 * canonical CC URLs. Never admit free-form appended qualifications. */
const COVER_LICENSES=new Set([
 "CC BY 4.0","CC BY 4.0 - Creative Commons Attribution 4.0 International",
 "CC BY-SA 4.0","CC BY-SA 4.0 - Creative Commons Attribution-Share Alike 4.0 International",
 "CC BY 2.0","CC BY 2.0 - Creative Commons Attribution 2.0 Generic",
 "https://creativecommons.org/licenses/by/4.0/","https://creativecommons.org/licenses/by-sa/4.0/","https://creativecommons.org/licenses/by/2.0/"
]);
const actualName=(value:unknown)=>typeof value==="string"&&Boolean(value.trim())&&!/^(?:unknown|n\/a|неизвестно|неизвестный автор|автор неизвестен|не указан|нет данных|-)$/iu.test(value.trim());
/** Permission and type must be explicit on the raw record for the exact media.
 * Historic credit/display is independent of permission for new framing. */
export function allowsNativeCardCover(doc:PhotoDoc,mediaId:number,mediaUrl:string):boolean {
 if(doc.status!=="published"||doc.moderationStatus!=="approved"||doc.permissionConfirmed!==true||!exactNativeCardPhoto(doc,mediaId,mediaUrl))return false;
 if(doc.rightsType==="own_photo")return actualName(doc.authorName)&&actualName(doc.sourceName);
 if(doc.rightsType==="public_domain")return Boolean(publicMediaCreditUrl(doc.sourceUrl));
 if(doc.rightsType!=="licensed"||!actualName(doc.authorName)||!publicMediaCreditUrl(doc.sourceUrl))return false;
 const license=doc.licenseText?.trim()||"";
 return COVER_LICENSES.has(license);
}
