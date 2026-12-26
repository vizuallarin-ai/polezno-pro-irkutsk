import type { CSSProperties } from "react";
import { DEFAULT_POINT, position, readEditorialCrop, type CropPoint } from "./editorial-crop";

/** A card-specific override, not a crop of the underlying Media record.
 * `null`/absent preserves the existing contain/portrait presentation.
 * `mediaId` is the exact native upload ID this crop was created for. */
export type CardFrame = { fit: "contain" } | ({ fit: "cover" } & CropPoint);
export type CardPresentation = { v: 1; mediaId: number; desktop: CardFrame; mobile?: CardFrame };
export type CardDevice = "desktop" | "mobile";
export const DEFAULT_CARD_FRAME: CardFrame = { fit: "contain" };
export const DEFAULT_CARD_COVER_FRAME: CardFrame = { fit: "cover", ...DEFAULT_POINT };

function plain(raw: unknown): raw is Record<string, unknown> {
 if(typeof raw!=="object"||raw===null||Array.isArray(raw))return false;
 const prototype=Object.getPrototypeOf(raw);return prototype===Object.prototype||prototype===null;
}
function keys(raw:Record<string,unknown>,required:string[],optional:string[]=[]):boolean {
 return required.every(k=>Object.hasOwn(raw,k))&&Object.keys(raw).every(k=>required.includes(k)||optional.includes(k));
}
function mediaId(value:unknown):number|undefined {
 return typeof value==="number"&&Number.isSafeInteger(value)&&value>0?value:undefined;
}
/** Payload has a single upload relation: a numeric ID or a populated native row.
 * Do not accept URL, string IDs, polymorphic or untrusted relationship shapes. */
export function cardCoverMediaId(value:unknown):number|undefined {
 return plain(value)&&Object.hasOwn(value,"id")?mediaId(value.id):mediaId(value);
}
export function readCardFrame(raw:unknown):CardFrame|undefined {
 if(!plain(raw)||!Object.hasOwn(raw,"fit"))return;
 if(raw.fit==="contain"&&keys(raw,["fit"]))return {fit:"contain"};
 if(raw.fit!=="cover"||!keys(raw,["fit","x","y","zoom"]))return;
 const parsed=readEditorialCrop({v:1,desktop:{x:raw.x,y:raw.y,zoom:raw.zoom}});
 return parsed?{fit:"cover",...parsed.desktop}:undefined;
}
export function readCardPresentation(raw:unknown):CardPresentation|undefined {
 if(!plain(raw)||!keys(raw,["v","mediaId","desktop"],["mobile"])||raw.v!==1)return;
 const id=mediaId(raw.mediaId),desktop=readCardFrame(raw.desktop);
 if(id===undefined||!desktop)return;
 const mobile=Object.hasOwn(raw,"mobile")?readCardFrame(raw.mobile):undefined;
 if(Object.hasOwn(raw,"mobile")&&!mobile)return;
 return {v:1,mediaId:id,desktop,...(mobile?{mobile}:{})};
}
/** Invoke only after the shared public-media barrier returned the exact media ID.
 * Missing, private/unresolved media or stale ID can never project a crop. */
export function cardPresentationForMedia(raw:unknown,publicMediaId:unknown):CardPresentation|undefined {
 const p=readCardPresentation(raw),id=mediaId(publicMediaId);
 return p&&id===p.mediaId?p:undefined;
}
export function validateCardPresentation(raw:unknown):true|string {
 return raw==null||readCardPresentation(raw)?true:"Некорректное оформление карточки. Сбросьте настройки и выберите изображение заново.";
}
/** Native hook contract: changes to unrelated fields leave the existing crop
 * untouched. Explicit new invalid/mismatched values fail validation; changing
 * the cover without providing a new matching override clears the old one. */
export type CardPresentationTransition = {kind:"unchanged"}|{kind:"clear"}|{kind:"set";value:CardPresentation}|{kind:"reject"};
export function cardPresentationTransition(previous:{cover?:unknown;cardPresentation?:unknown}|undefined,patch:Record<string,unknown>):CardPresentationTransition {
 const hasCover=Object.hasOwn(patch,"cover"),hasOverride=Object.hasOwn(patch,"cardPresentation");
 if(!hasCover&&!hasOverride)return {kind:"unchanged"};
 const priorId=cardCoverMediaId(previous?.cover),nextId=hasCover?cardCoverMediaId(patch.cover):priorId;
 if(hasOverride){
  if(patch.cardPresentation==null)return {kind:"clear"};
  const value=readCardPresentation(patch.cardPresentation);
  return value&&value.mediaId===nextId?{kind:"set",value}:{kind:"reject"};
 }
 if(priorId!==nextId||!nextId||!cardPresentationForMedia(previous?.cardPresentation,nextId))return {kind:"clear"};
 return {kind:"unchanged"};
}
export function cardFrameForDevice(presentation:CardPresentation,device:CardDevice):CardFrame {
 return device==="mobile"?presentation.mobile??presentation.desktop:presentation.desktop;
}
export function cardFrameImageStyle(frame:CardFrame):CSSProperties {
 const p=frame.fit==="cover"?frame:DEFAULT_POINT;
 return {objectFit:frame.fit,objectPosition:position(p),transformOrigin:position(p),transform:`scale(${p.zoom})`};
}
export function cardPresentationProps(presentation?:CardPresentation):{style?:CSSProperties;"data-card-presentation"?:"true"} {
 if(!presentation)return {};
 const d=cardFrameImageStyle(presentation.desktop),m=cardFrameImageStyle(cardFrameForDevice(presentation,"mobile"));
 return {"data-card-presentation":"true",style:{
  "--card-fit-d":d.objectFit,"--card-pos-d":d.objectPosition,"--card-transform-d":d.transform,
  "--card-fit-m":m.objectFit,"--card-pos-m":m.objectPosition,"--card-transform-m":m.transform,
 } as CSSProperties};
}