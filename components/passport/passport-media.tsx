import travelerStyles from "@/components/traveler/traveler-directory.module.css";
import { pressArchiveAnchor } from "@/lib/press-archive-anchor";
import { formatRussianText } from "@/lib/typography/russian";
import Image from "next/image";
import Link from "next/link";
import { sourceMarkImageStyle } from "@/lib/press-source-mark-frame";
import type { PassportMedia } from "@/lib/passport-media";
import { EditorialCard, EditorialCardAction } from "@/components/visual/editorial-card";

import { publishedPassportMedia,latestPress,passportPress,pressPublicationDate,pressCivilDay,sortPress } from "@/lib/passport-media";

export function PassportMediaSection({ enabled, items, mode="passport", travelerMode=false }: { enabled: boolean; items: PassportMedia[]; mode?:"passport"|"home"|"all"; travelerMode?:boolean }) {
 const rows=publishedPassportMedia(enabled,items);
 const publications=mode==="passport"?latestPress(passportPress(rows)):mode==="home"?latestPress(rows):sortPress(rows);
 if(!publications.length)return null;
 // The source catalogue and the remaining homepage press cards use the shared
 // editorial list family. The Passport detail section retains its existing layout.
 if(mode!=="passport")return <section aria-labelledby="passport-media-heading" className={travelerMode?"py-2":"mx-auto max-w-7xl px-6 py-12 lg:px-8 lg:py-16"}>
  <h2 id="passport-media-heading" className={mode==="all"?"sr-only":"type-section-title"}>{mode==="all"?"Публикации СМИ":"СМИ о нас"}</h2>
  <div className={travelerMode?travelerStyles.grid:"mt-7 grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3"}>
   {publications.map((item,index)=>{
    const day=pressCivilDay(item.publishedAt),date=pressPublicationDate(item.publishedAt);
    return <EditorialCard key={item.url+index} id={mode==="all"&&publications.findIndex(row=>row.url===item.url)===index?pressArchiveAnchor(item.url):undefined}
      kind="press" label="СМИ о нас" title={formatRussianText(item.title||"")}
      sourceName={item.outlet} sourceMark={item.sourceMark} sourceMarkFrame={item.sourceMarkFrame}
      editorialDate={day&&date?<time dateTime={day}>{date}</time>:undefined}
      summary={item.description?formatRussianText(item.description):undefined}
      actions={<EditorialCardAction href={item.url} external ariaLabel={(item.type==="video"?"Смотреть сюжет: ":"Читать публикацию: ")+(item.title||item.outlet)+" (внешний сайт)"}>{(item.type==="video"?"Смотреть сюжет":"Читать публикацию")+(travelerMode?" на внешнем сайте":"")}</EditorialCardAction>}
    />;
   })}
  </div>
  {mode==="home"&&<Link href="/press" className="sh-button sh-button--secondary mt-6">Все публикации СМИ</Link>}
 </section>;
 return <section aria-labelledby="passport-media-heading" className="mx-auto max-w-7xl px-6 py-12 lg:px-8 lg:py-16">
  {<h2 id="passport-media-heading" className="type-section-title">СМИ о нас</h2>}
  <div className="mt-7 grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
   {publications.map((item,index)=><article key={item.url+index} className="flex min-w-0 flex-col rounded-[var(--sh-radius-card-a)] border border-border bg-card p-5">
    <div className="flex items-center gap-3">
     {item.sourceMark?.url ? <span data-press-source-mark="circle" aria-hidden="true" className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-full border border-border bg-white">
       <Image src={item.sourceMark.url} alt="" width={140} height={140} className="max-w-none" style={sourceMarkImageStyle(item.sourceMarkFrame,item.sourceMark)}/>
     </span> : <span data-press-source-mark="circle" className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-border bg-muted font-medium text-baikal" aria-hidden="true">{item.outlet.trim().split(/\s+/u).slice(0,2).map(s=>s[0]).join("").toUpperCase()}</span>}
     <div className="min-w-0"><p className="font-medium break-words">{formatRussianText(item.outlet)}</p>
     {pressPublicationDate(item.publishedAt)&&<time className="text-xs text-muted-foreground" dateTime={pressCivilDay(item.publishedAt)}>{pressPublicationDate(item.publishedAt)}</time>}</div>
    </div>
    <h3 className="mt-4 text-lg font-medium leading-snug">{formatRussianText(item.title||"")}</h3>
    <div className="mt-3 flex items-start gap-3">{item.description&&<p className="min-w-0 flex-1 text-sm leading-relaxed text-muted-foreground">{formatRussianText(item.description)}</p>}{item.image?.url&&<Image src={item.image.url} alt={item.image.alt||item.title||item.outlet} width={item.image.width||200} height={item.image.height||200} className="h-auto max-h-44 w-auto max-w-[88px] shrink-0 rounded-[var(--sh-radius-media)] object-contain sm:max-w-[112px]"/>}</div>
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="sh-button sh-button--secondary self-start mt-4 max-w-full">{item.type==="video"?"Смотреть сюжет":"Читать публикацию"}<span className="sr-only"> на внешнем сайте</span></a>
   </article>)}
  </div>
  {<Link href="/press" className="sh-button sh-button--secondary mt-6">Все публикации СМИ</Link>}
 </section>;
}
