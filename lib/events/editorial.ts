/** Keep the native title intact; editorial series are a visual hierarchy only. */
export function eventEditorialTitle(title:string) {
 const m=/^(Нескучный лекторий|неслуЧАЙные истории)\s*:\s*(.+)$/iu.exec(title);
 return m?{series:m[1],theme:m[2]}:{series:null,theme:title};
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
