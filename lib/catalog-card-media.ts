import {cardPresentationForMedia} from "@/lib/card-presentation";
import type {EditorialCardMedia} from "@/components/visual/editorial-card";
import {classifyMediaPath,classifyOptimizerSource} from "@/lib/media-file-barrier";
import {publicMediaSignal} from "@/lib/search/media";
const staticImage=/^\/images\/[A-Za-z0-9][A-Za-z0-9_.-]*\.(?:svg|webp|png|jpe?g|avif)$/iu;
/** Same-origin catalog visual only. Managed aliases normalize to the native
 * guarded file path. No credentials/query strings, external hosts or traversal. */
export function catalogCardImageUrl(value:unknown):string|undefined{
 if(typeof value!=="string"||!value.trim())return;
 const url=value.trim();
 if(staticImage.test(url)&&!url.includes(".."))return url;
 const target=url.startsWith("/")&&!url.startsWith("//")&&!/[?#\\]/u.test(url)?classifyMediaPath(url):classifyOptimizerSource(url);
 return target.kind==="managed"?target.nativePath:undefined;
}
const text=(v:unknown)=>typeof v==="string"&&v.trim()?v.trim():undefined;
const dimension=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>0?v:undefined;
/** Never feed a raw CMS media relation into a card, even if the parent is published. */
export function catalogPublicMedia(raw:unknown,presentation?:unknown):EditorialCardMedia|undefined{
 const media=publicMediaSignal(raw);if(!media?.url)return;
 const safeUrl=catalogCardImageUrl(media.url);if(!safeUrl)return;
 const target=classifyMediaPath(safeUrl);
 if(target.kind!=="managed"||!media.filename||media.filename!==target.filename)return;
 const row=raw as Record<string,unknown>;
 // Require an image MIME when CMS provides one; no PDF/audio/video in cover previews.
 if(typeof row.mimeType==="string"&&!row.mimeType.startsWith("image/"))return;
 const width=dimension(row.width),height=dimension(row.height);
 const frame=cardPresentationForMedia(presentation,media.id);
 return {id:media.id,url:target.nativePath,alt:text(media.alt),...(width&&height?{width,height}:{}),caption:text(row.caption),...(frame?{presentation:frame}:{})};
}
