import type { CSSProperties } from "react";

export type SourceMarkFrame = { v:1; mediaId:number; fit:"contain"|"cover"; x:number; y:number; zoom:number };
const record=(v:unknown):Record<string,unknown>|undefined=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:undefined;
export function sourceMarkId(value:unknown):number|undefined {
 const relation=record(value)?.value;const raw=record(value)?.id??record(relation)?.id??relation??value;
 const id=typeof raw==="string"&&/^\d+$/u.test(raw)?Number(raw):raw;
 return typeof id==="number"&&Number.isSafeInteger(id)&&id>0?id:undefined;
}
export const defaultSourceMarkFrame=(mediaId:number):SourceMarkFrame=>({v:1,mediaId,fit:"contain",x:50,y:50,zoom:1});
export function readSourceMarkFrame(value:unknown,mediaId?:number):SourceMarkFrame|undefined {
 const r=record(value);if(!r||r.v!==1||typeof r.mediaId!=="number"||!sourceMarkId(r.mediaId)||Object.keys(r).some(k=>!["v","mediaId","fit","x","y","zoom"].includes(k))||!(r.fit==="contain"||r.fit==="cover"))return;
 if(mediaId!==undefined&&r.mediaId!==mediaId)return;
 const valid=(n:unknown,min:number,max:number):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max;
 if(!valid(r.x,0,100)||!valid(r.y,0,100)||!valid(r.zoom,1,2.5))return;
 return {v:1,mediaId:r.mediaId,fit:r.fit,x:r.x,y:r.y,zoom:r.zoom};
}
export function validateSourceMarkFrame(value:unknown) {return value==null||!!readSourceMarkFrame(value)||"Некорректный кадр логотипа. Сбросьте настройки и задайте кадр заново.";}
/** The largest inscribed rectangle with original aspect ratio keeps all pixels
 * inside the circle at the centered default. Unknown dimensions use a safe square. */
export function sourceMarkImageStyle(frame?:SourceMarkFrame,dimensions?:{width?:number|null;height?:number|null}|null):CSSProperties {
 const f=frame??defaultSourceMarkFrame(1);
 const w=dimensions?.width,h=dimensions?.height;
 const ratio=typeof w==="number"&&typeof h==="number"&&Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0?w/h:1;
 const diagonal=Math.hypot(ratio,1),width=f.fit==="contain"?99*ratio/diagonal:100,height=f.fit==="contain"?99/diagonal:100;
 return {position:"absolute",left:`${(100-width)*f.x/100}%`,top:`${(100-height)*f.y/100}%`,width:`${width}%`,height:`${height}%`,objectFit:f.fit,objectPosition:`${f.x}% ${f.y}%`,transform:`scale(${f.zoom})`,transformOrigin:`${f.x}% ${f.y}%`};
}