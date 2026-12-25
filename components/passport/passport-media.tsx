import { pressArchiveAnchor } from "@/lib/press-archive-anchor";
import { formatRussianText } from "@/lib/typography/russian";
import Image from "next/image";
import Link from "next/link";
import type { PassportMedia } from "@/lib/passport-media";
import { publishedPassportMedia,latestPress,passportPress,pressPublicationDate,isWidePressSourceMark } from "@/lib/passport-media";

export function PassportMediaSection({ enabled, items, mode="passport" }: { enabled: boolean; items: PassportMedia[]; mode?:"passport"|"home"|"all" }) {
 const rows=publishedPassportMedia(enabled,items);
 const publications=mode==="passport"?passportPress(rows).slice(0,3):mode==="home"?latestPress(rows):rows;
 if(!publications.length)return null;
 return <section aria-labelledby="passport-media-heading" className="mx-auto max-w-7xl px-6 py-12 lg:px-8 lg:py-16">
  {mode!=="all"&&<h2 id="passport-media-heading" className="type-section-title">О проекте рассказывают</h2>}
  {mode==="all"&&<h2 id="passport-media-heading" className="sr-only">Публикации СМИ</h2>}
  <div className="mt-7 grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
   {publications.map((item,index)=><article id={mode==="all"&&publications.findIndex(row=>row.url===item.url)===index?pressArchiveAnchor(item.url):undefined} key={item.url+index} className="flex min-w-0 flex-col rounded-[var(--sh-radius-card-a)] border border-border bg-card p-5">
    <div className="flex items-center gap-3">
     {item.sourceMark?.url ? <span data-press-source-mark={isWidePressSourceMark(item.sourceMark) ? "wide" : "square"} className={`relative grid shrink-0 place-items-center rounded-[var(--sh-radius-control)] border border-border bg-card ${isWidePressSourceMark(item.sourceMark) ? "h-12 w-[76px] sm:h-[52px] sm:w-[88px]" : "h-12 w-12"}`}>
       <Image src={item.sourceMark.url} alt="" fill sizes={isWidePressSourceMark(item.sourceMark) ? "(min-width: 640px) 88px, 76px" : "48px"} className="object-contain"/>
     </span> : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-muted font-medium text-baikal" aria-hidden="true">{item.outlet.trim().split(/\s+/u).slice(0,2).map(s=>s[0]).join("").toUpperCase()}</span>}
     <div className="min-w-0"><p className="font-medium break-words">{formatRussianText(item.outlet)}</p>
     {pressPublicationDate(item.publishedAt)&&<time className="text-xs text-muted-foreground" dateTime={item.publishedAt ?? undefined}>{pressPublicationDate(item.publishedAt)}</time>}</div>
    </div>
    <h3 className="mt-4 text-lg font-medium leading-snug">{formatRussianText(item.title||"")}</h3>
    <div className="mt-3 flex items-start gap-3">{item.description&&<p className="min-w-0 flex-1 text-sm leading-relaxed text-muted-foreground">{formatRussianText(item.description)}</p>}{item.image?.url&&<Image src={item.image.url} alt={item.image.alt||item.title||item.outlet} width={item.image.width||200} height={item.image.height||200} className="h-auto max-h-44 w-auto max-w-[88px] shrink-0 rounded-[var(--sh-radius-media)] object-contain sm:max-w-[112px]"/>}</div>
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="sh-context-action mt-4 text-sm text-baikal">{item.type==="video"?"Смотреть сюжет":"Читать публикацию"} <span aria-label="на внешнем сайте">↗</span></a>
   </article>)}
  </div>
  {mode!=="all"&&<Link href="/press" className="sh-button sh-button--secondary mt-6">Все публикации СМИ →</Link>}
 </section>;
}
