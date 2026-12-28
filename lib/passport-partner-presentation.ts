import type { PassportPartner } from "../components/passport/passport-experience";

// Only the existing published projection is accepted; no raw Payload record is used.
export function partnerDetailHref(id: string): string | null {
  return /^[1-9]\d{0,15}$/.test(id) && Number.isSafeInteger(Number(id)) ? `/passport/partners/${id}` : null;
}
export function selectPublishedPartner(partners: readonly PassportPartner[], id: string): PassportPartner | null {
  if (!partnerDetailHref(id)) return null;
  const matches = partners.filter(partner => partner.id === id && partner.status === "published" && !partner.demo);
  return matches.length === 1 ? matches[0] : null;
}
// Extract only explicit short title lines preceding the conditions heading.
// Unstructured future content remains available in full on the detail page.
export function shortStampTitles(value: string): string[] {
  const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const boundary = lines.findIndex(line => /^Условия\s+получения\s+печат(?:и|ей)(?:\s|[.:,]|$)/iu.test(line));
  if (boundary < 1 || boundary > 4) return [];
  const labels = lines.slice(0, boundary);
  return labels.every(line => line.length <= 100) ? labels : [];
}

/** A verified owner presentation alias, never a changed native name. */
export function passportPartnerPresentation(partner:PassportPartner){
 const owner=partner.id==="1"&&partner.status==="published"&&!partner.demo&&partner.name.replace(/\s+/gu," ").trim().toLocaleLowerCase("ru")==="полезно.про.иркутск / ямщикова алёна";
 return owner?{title:"Полезно про Иркутск",byline:"Алёна Ямщикова",contactHref:"/contact#lead-form"}:{title:partner.name,byline:null,contactHref:null};
}
export function passportStampCountLabel(count:number):string|null{
 if(!Number.isSafeInteger(count)||count<=0)return null;
 const n=count%10,teens=count%100>=11&&count%100<=14;
 return `${count} ${teens||n===0||n>=5?"печатей":n===1?"печать":"печати"}`;
}
export const PARTNER_PAGE_SIZE=12;
export const PARTNER_PREVIEW_SIZE=6;
export function passportPartnerPage(total:number,requested:number){
 const pages=Math.max(1,Math.ceil(total/PARTNER_PAGE_SIZE));
 const page=Number.isSafeInteger(requested)&&requested>0?Math.min(requested,pages):1;
 return {page,pages,start:(page-1)*PARTNER_PAGE_SIZE,end:page*PARTNER_PAGE_SIZE};
}

export function passportDirectoryHref({query="",category="all",version="all",page=1,hash=""}:{query?:string;category?:string;version?:string;page?:number;hash?:string}={}){
 const params=new URLSearchParams();
 if(query.trim())params.set("q",query.trim().slice(0,96));
 if(category!=="all")params.set("category",category);
 if(version==="adult"||version==="child")params.set("version",version);
 if(Number.isSafeInteger(page)&&page>1)params.set("page",String(page));
 return "/passport/partners"+(params.size?`?${params}`:"")+( /^#stamp-[1-9]\d{0,15}$/.test(hash)?hash:"");
}
export function passportPartnerReturnHref(partners:readonly PassportPartner[],id:string){
 const index=partners.findIndex(p=>p.id===id);
 return index>=PARTNER_PREVIEW_SIZE?passportDirectoryHref({page:Math.floor(index/PARTNER_PAGE_SIZE)+1,hash:`#stamp-${id}`}):`/passport#stamp-${id}`;
}
