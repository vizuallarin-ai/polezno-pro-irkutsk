import {normalizePublicHttpsUrl} from "@/lib/contact-display";
import {coordinatePairState} from "./geo-calendar-model";
import {publishedPassportMedia,type PassportMedia} from "@/lib/passport-media";
import {hasCompletePublishedPassportSet} from "@/lib/sitemap-contract";
import {FACT_TARGETS} from "./fact-evidence-contract";
type Row=Record<string,unknown>;
export const asPassportRow=(v:unknown):Row=>v&&typeof v==="object"&&!Array.isArray(v)?v as Row:{};
export const presentText=(v:unknown)=>typeof v==="string"&&v.trim().length>0;
export type LinkFormat="missing"|"https"|"relative"|"http"|"other";
export function passportLinkFormat(v:unknown):LinkFormat{
 if(!presentText(v))return "missing";
 const text=(v as string).trim();
 if(/[\u0000-\u001f\u007f\\]/u.test(text))return "other";
 if(text.startsWith("/")&&!text.startsWith("//"))return "relative";
 if(normalizePublicHttpsUrl(text))return "https";
 try{const u=new URL(text);if(u.protocol==="http:"&&!u.username&&!u.password&&u.hostname)return "http";}catch{}
 return "other";
}
export const PARTNER_FACT_KEYS=Object.keys(FACT_TARGETS.partners.fields);
export function partnerCompleteness(input:unknown){
 const r=asPassportRow(input);
 const coordinates=coordinatePairState(r.latitude,r.longitude);
 return {edition:r.adult===true&&r.child===true?"both":r.adult===true?"adult":r.child===true?"child":"none",coordinates,linkFormat:passportLinkFormat(r.url),
 fields:PARTNER_FACT_KEYS.map(key=>({key,label:FACT_TARGETS.partners.fields[key as keyof typeof FACT_TARGETS.partners.fields].label,recorded:key==="coordinates"?coordinates!=="missing":presentText(r[key])}))};
}
export function passportMediaReadiness(enabled:unknown,input:unknown){
 const items=Array.isArray(input)?input:[];
 const limited=items.length>100||input!=null&&!Array.isArray(input);
 const checked=items.slice(0,100).map(asPassportRow);
 const published=checked.filter(r=>r.status==="published").length;
 const eligible=publishedPassportMedia(true,checked as unknown as PassportMedia[]).length;
 return {enabled:enabled===true,checked:checked.length,published,eligible,visibleByExistingGate:enabled===true?eligible:0,limited};
}
export function passportEditionCompleteness(input:unknown){
 const r=asPassportRow(input);
 return {titleRecorded:presentText(r.title),summaryRecorded:presentText(r.summary),descriptionRecorded:presentText(r.description),rulesRecorded:presentText(r.rules),purchaseTextRecorded:presentText(r.purchaseText),purchaseLinkFormat:passportLinkFormat(r.purchaseUrl)};
}
export function passportSetReadiness(rows:readonly Row[],limited:boolean){
 return limited?null:hasCompletePublishedPassportSet(rows);
}

