import { normalizePublicHttpsUrl } from "@/lib/contact-display";
import { readSourceMarkFrame, sourceMarkId, type SourceMarkFrame } from "@/lib/press-source-mark-frame";

type Image = { id?:number; url?: string | null; alt?: string | null; visibility?: string; width?: number | null; height?: number | null };
export const PRESS_TOPICS = ["passport","project","excursions","events","other"] as const;
export type PassportMedia = {
  outlet: string; title?: string | null; description?: string | null;
  publishedAt?: string | null; type: "article" | "video"; url?: string | null;
  status: "draft" | "published"; topic?: string | null;
  image?: Image | number | null; sourceMark?: Image | number | null; sourceMarkFrame?: SourceMarkFrame | null;
};
const safeImage = (value: PassportMedia["image"]) =>
  typeof value === "object" && value?.visibility === "public" && typeof value.url === "string" && value.url
    ? { id:sourceMarkId(value),url: value.url, alt: value.alt ?? "", visibility: "public", width: typeof value.width === "number" && value.width > 0 ? value.width : null, height: typeof value.height === "number" && value.height > 0 ? value.height : null } : null;

/** Legacy rows remain general press until their subject is explicitly verified. */
export function publishedPassportMedia(enabled: boolean, items: PassportMedia[]) {
  if (!enabled) return [];
  return items.filter(item => item.status === "published" && item.outlet?.trim() &&
    item.title?.trim() && normalizePublicHttpsUrl(item.url)).map(item => {
      const sourceMark=safeImage(item.sourceMark);
      return {outlet: item.outlet, title: item.title, description: item.description, publishedAt: item.publishedAt,
      type: item.type, status: item.status, topic: PRESS_TOPICS.includes(item.topic as typeof PRESS_TOPICS[number]) ? item.topic : null,
      url: normalizePublicHttpsUrl(item.url)!,image: safeImage(item.image), sourceMark,
      sourceMarkFrame:sourceMark?.id?readSourceMarkFrame(item.sourceMarkFrame,sourceMark.id):undefined};
    });
}
export const passportPress = <T extends PassportMedia>(items: T[]) => items.filter(item => item.topic === "passport");
const dayParts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Irkutsk",year:"numeric",month:"2-digit",day:"2-digit"});
const validDay=(s:string)=>{const d=new Date(`${s}T00:00:00Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;};
/** Civil date in Irkutsk; invalid/missing records remain last, equal days keep native row order. */
export function pressCivilDay(value?:string|null):string|undefined {
 if(typeof value!=="string")return;
 if(/^\d{4}-\d{2}-\d{2}$/u.test(value))return validDay(value)?value:undefined;
 if(!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/u.test(value)||!validDay(value.slice(0,10)))return;
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return;
 const parts=Object.fromEntries(dayParts.formatToParts(d).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`;
}
export const sortPress = <T extends PassportMedia>(items:T[])=>items.map((item,index)=>({item,index,day:pressCivilDay(item.publishedAt)??""})).sort((a,b)=>b.day.localeCompare(a.day)||a.index-b.index).map(row=>row.item);
export const latestPress = <T extends PassportMedia>(items:T[],limit=3)=>sortPress(items).slice(0,limit);
export function pressPublicationDate(value?: string|null): string | null {
 const day=pressCivilDay(value);return day?new Date(`${day}T12:00:00Z`).toLocaleDateString("ru-RU",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"}):null;
}