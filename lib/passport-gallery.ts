export type GalleryAsset = { url: string; alt: string; caption: string; fit: "contain"|"cover"; x: number; y: number; zoom: number; width?:number; height?:number };
const record = (v:unknown) => v && typeof v === "object" ? v as Record<string,unknown> : null;
const bounded = (v:unknown, lower:number, upper:number, fallback:number) => typeof v==="number" && Number.isFinite(v) ? Math.max(lower,Math.min(upper,v)) : fallback;
export function passportGallery(value:unknown, preview=false): GalleryAsset[] {
 if(!Array.isArray(value))return [];
 return value.slice(0,12).flatMap(entry=>{
  const row=record(entry), image=record(row?.image);
  if(!row||!image||(!preview&&image.visibility!=="public")||typeof image.url!=="string"||!image.url||typeof image.mimeType!=="string"||!image.mimeType.startsWith("image/"))return [];
  const dimensions=typeof image.width==="number"&&typeof image.height==="number"&&Number.isFinite(image.width)&&Number.isFinite(image.height)&&image.width>0&&image.height>0?{width:image.width,height:image.height}:{};
  return [{...dimensions,url:image.url,alt:typeof image.alt==="string"?image.alt:"Разворот паспорта",caption:typeof row.caption==="string"?row.caption:"",
   fit:row.fit==="cover"?"cover" as const:"contain" as const,x:bounded(row.x,0,100,50),y:bounded(row.y,0,100,50),zoom:bounded(row.zoom,1,2,1)}];
 });
}

/** The adult cover is already shown in the product hero. Exclude only that
 * exact source URL from the remaining presentation; never edit the CMS rows,
 * captions, order, crop metadata, or the original files. */
export function passportProductGallery(items:readonly GalleryAsset[]|undefined):{hero?:GalleryAsset;gallery:GalleryAsset[]} {
 const assets=items??[],hero=assets[0]?.url?assets[0]:undefined;
 return {hero,gallery:hero?assets.filter(item=>item.url!==hero.url):[...assets]};
}

/** Exact stored source geometry, not an arbitrary mobile frame. Unknown
 * dimensions fall back to the established 16:9 contain frame (no crop). */
export function passportAssetAspectRatio(asset: Pick<GalleryAsset,"width"|"height">|undefined):string {
 const width=asset?.width,height=asset?.height;
 return typeof width==="number"&&typeof height==="number"&&Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0
  ? `${width} / ${height}` : "16 / 9";
}
