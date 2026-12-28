import {classifyMediaPath} from "@/lib/media-file-barrier";

/** Server-issued, exact original-media binding. No raw rights/author fields
 * enter a card or client renderer through this framing signal. */
export type PhotoDayFrame={fit:"cover"|"original";mediaId:number;imageSrc:string};
type MediaGeometry={id?:unknown;url?:unknown;width?:unknown;height?:unknown};
const pixels=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
/** Square/portrait, very wide or unknown images cannot be auto-cropped.
 * BigInt comparison admits 4:3 at exactly 25% loss without rounding drift.
 * A 16:9 cover retains min(sourceRatio/targetRatio,targetRatio/sourceRatio). */
export function photoDayGeometry(width:unknown,height:unknown){
 if(!pixels(width)||!pixels(height))return;
 const w=BigInt(width)*BigInt(9),h=BigInt(height)*BigInt(16);
 const kept=w<h?w:h,whole=w<h?h:w;
 return {width,height,loss:1-Number(kept)/Number(whole),exact:w===h,
  landscape:width>height,canCover:kept*BigInt(4)>=whole*BigInt(3)};
}
/** Exact native identity, also required for an original-ratio visual. */
export function photoDayNativeIdentity(media:MediaGeometry|null|undefined):{id:number;url:string}|undefined{
 if(!media||!pixels(media.id)||typeof media.url!=="string")return;
 const path=classifyMediaPath(media.url);
 if(path.kind!=="managed"||path.nativePath!==media.url)return;
 return {id:media.id,url:media.url};
}
/** Revalidate a server DTO when projecting the archive and rendering the card.
 * The original raw-photo proof is required at the server producer; this
 * helper cannot infer rights or construct a covering signal from dimensions. */
export function photoDayFrameForMedia(raw:unknown,media:MediaGeometry|null|undefined):PhotoDayFrame|undefined{
 const native=photoDayNativeIdentity(media);
 if(!media||!native||!raw||typeof raw!=="object"||Array.isArray(raw))return;
 const frame=raw as Record<string,unknown>;
 if(Object.keys(frame).sort().join(",")!=="fit,imageSrc,mediaId"||(frame.fit!=="cover"&&frame.fit!=="original")||
  frame.mediaId!==native.id||frame.imageSrc!==native.url)return;
 const g=photoDayGeometry(media.width,media.height);
 if(!g||(frame.fit==="original"?!g.exact:g.exact||!g.canCover))return;
 return {fit:frame.fit,mediaId:native.id,imageSrc:native.url};
}
export function photoDayVisualMode(media:(MediaGeometry&{photoDayFrame?:unknown})|null|undefined):"original"|"cover"|undefined{
 return photoDayFrameForMedia(media?.photoDayFrame,media)?.fit;
}
