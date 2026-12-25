/** Home preview only: the archive/detail retains its full existing copy. */
export function homePreviewText(value:string|undefined,limit=112):string|undefined{
 const clean=value?.trim().replace(/\s+/gu," ");if(!clean)return undefined;
 const chars=Array.from(clean);if(chars.length<=limit)return clean;
 const slice=chars.slice(0,limit).join("");
 const boundary=slice.lastIndexOf(" ");
 return (boundary>limit*.6?slice.slice(0,boundary):slice).trimEnd().replace(/[,:;]$/u,"")+"…";
}
