import {catalogCardImageUrl} from "@/lib/catalog-card-media";
import {classifyMediaPath} from "@/lib/media-file-barrier";
import {hasR1RouteCardFallback} from "@/lib/route-geometry/r1-static-preview";

const APPROVED_ROUTE_VISUALS:Record<string,{src:string;alt:string;credit:string}>={
 "irkutsk-first-morning":{src:"/media/irkutsk-ornate-building-ilya-kiselev-800x600.webp",alt:"Декоративные детали фасада в Иркутске",credit:"Фото: Илья Киселёв"},
 "wooden-irkutsk":{src:"/media/irkutsk-alena-wooden-street-anna-samoilova-800x600.webp",alt:"Алёна Ямщикова у деревянного фасада в Иркутске",credit:"Фото: Анна Самойлова"},
 "not-for-postcards":{src:"/media/irkutsk-classical-facade-ilya-kiselev-800x600.webp",alt:"Светлый фасад с колоннами в Иркутске",credit:"Фото: Илья Киселёв"}
};

/** Match the existing catalogue source decision. A syntactically valid
 * legacy path alone proves neither public availability nor permission to crop. */
export function routeCardCoverSource(kind:"route"|"excursion",slug:unknown,cover:string|undefined){
 const declared=cover?.trim();
 // Only the exact existing static placeholder is symbolic; a native image
 // whose filename happens to include map-preview.svg is still an image.
 const placeholder=declared==="/images/map-preview.svg";
 const approvedVisual=kind==="route"&&typeof slug==="string"&&(!declared||placeholder)
   &&Object.hasOwn(APPROVED_ROUTE_VISUALS,slug)?APPROVED_ROUTE_VISUALS[slug]:undefined;
 // The URL parser normalizes both literal and mixed percent-encoded dot
 // segments. Reject their raw spelling before the inherited path classifier.
 const ambiguousSyntax=Boolean(declared&&(/[?#]/u.test(declared)||/(?:^|\/)(?:\.|%2e){1,2}(?=\/|$)/iu.test(declared)));
 const candidate=ambiguousSyntax?undefined:catalogCardImageUrl((!placeholder&&declared)||approvedVisual?.src);
 // Managed aliases may address other upload types too. A cover is an image,
 // not an arbitrary media document; canonicalize before checking extension.
 const url=candidate&&/\.(?:avif|gif|jpe?g|png|svg|webp)$/iu.test(candidate)?candidate:undefined;
 const unrecognizedLegacy=Boolean(declared&&!placeholder&&!url);
 return {url,approvedVisual,unrecognizedLegacy,automaticMap:kind==="route"&&!url&&hasR1RouteCardFallback(slug)};
}
/** Portrait treatment is not a crop. A persisted frame (including contain)
 * wins over that treatment. The native admin preview uses the same rule. */
export function routeCardPortrait(width:number|null|undefined,height:number|null|undefined,hasPresentation:boolean){
 return !hasPresentation&&Boolean(width&&height&&height/width>.9);
}

export type NativeCoverPreview={id:number;url:string;visibility?:string;width?:number;height?:number};
/** Staff preview can show the exact private upload; it cannot treat a
 * different file or an arbitrary API/remote URL as that selected image. */
export function routeNativeCoverPreview(raw:unknown,id:number):NativeCoverPreview|undefined{
 if(!raw||typeof raw!=="object"||!Number.isSafeInteger(id)||id<=0)return;
 const r=raw as Record<string,unknown>;
 if(r.id!==id||typeof r.url!=="string"||typeof r.filename!=="string"||typeof r.mimeType!=="string"||!/^image\/(jpeg|png|webp)$/iu.test(r.mimeType))return;
 const url=routeCardCoverSource("route",undefined,r.url).url;
 if(!url)return;
 const target=classifyMediaPath(url);
 if(target.kind!=="managed"||target.nativePath!==url||target.filename!==r.filename)return;
 const dimension=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>0?v:undefined;
 return {id,url,visibility:typeof r.visibility==="string"?r.visibility:undefined,width:dimension(r.width),height:dimension(r.height)};
}
