import type { RegistryField } from "./page-field-registry";
import { PAGE_SURFACES } from "./page-field-locations";
import { normalizeHeading, PUBLIC_HEADING_DEFAULTS, visibleHeadingText } from "@/lib/public-headings";

export type HeadingSnapshot={field:string;value:string;defaultValue:string;version:string;renderedHash:string};
export type HeadingSaveCommand={field:string;expected:string;value:string};
export type HeadingSaveResponse={ok:true;changed:boolean;snapshot:HeadingSnapshot;revalidation:"requested"|"unavailable"|"not-needed"};
const own=(key:string)=>Object.prototype.hasOwnProperty.call(PUBLIC_HEADING_DEFAULTS,key);
export function directHeadingEligible(field:RegistryField|undefined|null):boolean{
  return Boolean(field&&field.owner.kind==="global"&&field.owner.slug==="public-headings"&&field.fieldPath===field.id&&field.type==="textarea"&&field.state==="registered"&&own(field.id)&&
    field.locations.some(l=>l.state==="active"&&!("collection" in PAGE_SURFACES[l.surface])));
}
export const headingDefault=(field:string)=>own(field)?PUBLIC_HEADING_DEFAULTS[field]:undefined;
const controls=/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u;
export function parseHeadingSave(raw:unknown):HeadingSaveCommand|null{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const x=raw as Record<string,unknown>;
  if(Object.keys(x).length!==3||!Object.keys(x).every(k=>["field","expected","value"].includes(k)))return null;
  if(typeof x.field!=="string"||!own(x.field)||typeof x.expected!=="string"||!/^[a-f0-9]{64}$/.test(x.expected)||typeof x.value!=="string"||x.value.length>1200||controls.test(x.value))return null;
  const value=normalizeHeading(x.value)||PUBLIC_HEADING_DEFAULTS[x.field];
  if(value.length>600||value.split("\n").length>12)return null;
  return {field:x.field,expected:x.expected,value};
}
export function canonicalHeadingValue(field:string,row:unknown):string{
  const fallback=headingDefault(field);if(fallback===undefined)throw Error("Unknown heading");
  const raw=row&&typeof row==="object"&&!Array.isArray(row)?(row as Record<string,unknown>)[field]:undefined;
  return normalizeHeading(raw)||fallback;
}
export function headingRenderedValue(field:string,value:string):string{return visibleHeadingText({[field]:value},field);}
