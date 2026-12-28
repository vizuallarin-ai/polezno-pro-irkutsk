import media from "@/docs/owner-content/licensed-city-media/manifest.json";
import {routeCardCoverSource} from "@/lib/route-card-cover-source";
import {classifyMediaPath} from "@/lib/media-file-barrier";

function manifestCredit(photo:typeof media.photos[number]|undefined){
  if (!photo) return undefined;
  return {alt:photo.alt, title:photo.title, sourceTitle:photo.sourceTitle, modification:photo.modification, author:photo.author, source:photo.sourcePage,
    license:photo.license ?? media.license, licenseUrl:photo.licenseUrl ?? media.licenseUrl};
}
/** Existing detail-page projection remains unchanged until its image
 * admission is reviewed separately; do not strip existing attribution. */
export function licensedCover(src?: string | null) {
  if (!src || !/^\/(?:api\/media\/file|media)\//.test(src)) return undefined;
  const filename = src.split("?")[0].split("/").pop()?.replace(/-\d+x\d+(?=\.)/, "");
  return manifestCredit(media.photos.find(item => item.filename === filename));
}
/** Catalogue/related cards already use admitted local sources. Bind their
 * credit to the same exact canonical managed filename and retain the existing
 * manifest/derivative-name contract, not a new inference about crop rights. */
export function licensedCardCover(src?: string | null) {
  const url=routeCardCoverSource("route",undefined,src??undefined).url;
  if(!url)return undefined;
  const target=classifyMediaPath(url);
  if(target.kind!=="managed"||target.nativePath!==url)return undefined;
  const original=target.filename.replace(/-\d+x\d+(?=\.)/, "");
  return manifestCredit(media.photos.find(item => item.filename === target.filename)
    ?? media.photos.find(item => item.filename === original));
}
