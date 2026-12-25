/** Optional native subtitle is independently editable; never parse a delimiter from the title. */
export function eventEditorialTitle(title:string,subtitle?:string|null) {
 return {theme:title,series:typeof subtitle==="string"&&subtitle.trim()?subtitle.trim():null};
}
/** The list stays skimmable; the detail renders the full canonical description. */
export function eventListSummary(description:unknown,limit=215) {
 if(typeof description!=="string")return "";
 const paragraphs=description.trim().split(/\n\s*\n/u);
 const primary=paragraphs.find(p=>/^Что делаем\s*:/iu.test(p)) || paragraphs[0] || "";
 const readable=primary.replace(/^Что делаем\s*:\s*/iu,"").replace(/\s+/gu," ").trim();
 if(readable.length<=limit)return readable;
 const clipped=readable.slice(0,limit),last=clipped.lastIndexOf(" ");
 return (last>limit*.65?clipped.slice(0,last):clipped).replace(/[.,;:\-]+$/u,"")+"…";
}
/** Format only an explicit numeric per-person RUB amount; preserve complex/free text. */
export function formatEventPrice(value?:string|null): string {
 const raw=value?.trim()||"";
 const m=/^([0-9]+(?:[\u00a0\u202f ]+[0-9]{3})*)\s*(?:руб\.?|рублей|рубля|₽)\s*\/\s*(?:чел\.?|человек(?:а)?)$/iu.exec(raw);
 if(!m)return raw;
 const n=Number(m[1].replace(/\s/gu,""));
 return Number.isSafeInteger(n)&&n>=0?`${new Intl.NumberFormat("ru-RU").format(n)} ₽ / чел.`:raw;
}
