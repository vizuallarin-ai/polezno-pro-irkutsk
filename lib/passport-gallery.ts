export type GalleryAsset = { url: string; alt: string; caption: string; fit: "contain"|"cover"; x: number; y: number; zoom: number };
const record = (v:unknown) => v && typeof v === "object" ? v as Record<string,unknown> : null;
const bounded = (v:unknown, lower:number, upper:number, fallback:number) => typeof v==="number" && Number.isFinite(v) ? Math.max(lower,Math.min(upper,v)) : fallback;
export function passportGallery(value:unknown, preview=false): GalleryAsset[] {
 if(!Array.isArray(value))return [];
 return value.slice(0,12).flatMap(entry=>{
  const row=record(entry), image=record(row?.image);
  if(!row||!image||(!preview&&image.visibility!=="public")||typeof image.url!=="string"||!image.url||typeof image.mimeType!=="string"||!image.mimeType.startsWith("image/"))return [];
  return [{url:image.url,alt:typeof image.alt==="string"?image.alt:"Разворот паспорта",caption:typeof row.caption==="string"?row.caption:"",
   fit:row.fit==="cover"?"cover" as const:"contain" as const,x:bounded(row.x,0,100,50),y:bounded(row.y,0,100,50),zoom:bounded(row.zoom,1,2,1)}];
 });
}
