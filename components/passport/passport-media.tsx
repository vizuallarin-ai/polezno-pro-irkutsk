import { formatRussianText } from "@/lib/typography/russian";
import Image from "next/image";
import Link from "next/link";
import type { PassportMedia } from "@/lib/passport-media";
import { publishedPassportMedia,latestPress,passportPress } from "@/lib/passport-media";

export function PassportMediaSection({ enabled, items, mode="passport" }: { enabled: boolean; items: PassportMedia[]; mode?:"passport"|"home"|"all" }) {
 const rows=publishedPassportMedia(enabled,items);
 const publications=mode==="passport"?passportPress(rows).slice(0,3):mode==="home"?latestPress(rows):rows;
 if(!publications.length)return null;
 return <section aria-labelledby="passport-media-heading" className="mx-auto max-w-7xl px-6 py-12 lg:px-8 lg:py-16">
  {mode!=="all"&&<h2 id="passport-media-heading" className="type-section-title">О проекте рассказывают</h2>}
  {mode==="all"&&<h2 id="passport-media-heading" className="sr-only">Публикации СМИ</h2>}
  <div className="mt-7 grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
   {publications.map((item,index)=><article key={item.url+index} className="flex min-w-0 flex-col rounded-[var(--sh-radius-card-a)] border border-border bg-card p-5">
    <div className="flex items-center gap-3">
     <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-muted font-medium text-baikal">
      {item.sourceMark?.url?<Image src={item.sourceMark.url} alt="" fill sizes="44px" className="object-contain"/>:<span aria-hidden="true">{item.outlet.trim().split(/\s+/u).slice(0,2).map(s=>s[0]).join("").toUpperCase()}</span>}
     </span>
     <div className="min-w-0"><p className="font-medium break-words">{formatRussianText(item.outlet)}</p>
     {item.publishedAt&&Number.isFinite(Date.parse(item.publishedAt))&&<time className="text-xs text-muted-foreground" dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleDateString("ru-RU",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"})}</time>}</div>
    </div>
    {item.image?.url&&<div className="relative mt-4 aspect-video overflow-hidden rounded-[var(--sh-radius-media)]"><Image src={item.image.url} alt={item.image.alt||item.title||item.outlet} fill sizes="(min-width:1280px) 360px, (min-width:768px) 45vw, 90vw" className="object-contain"/></div>}
    <h3 className="mt-4 text-lg font-medium leading-snug">{formatRussianText(item.title||"")}</h3>
    {item.description&&<p className="mt-3 text-sm leading-relaxed text-muted-foreground">{formatRussianText(item.description)}</p>}
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="sh-context-action mt-4 text-sm text-baikal">{item.type==="video"?"Смотреть сюжет":"Читать публикацию"} <span aria-label="на внешнем сайте">↗</span></a>
   </article>)}
  </div>
  {mode!=="all"&&<Link href="/press" className="sh-button sh-button--secondary mt-6">Все публикации СМИ →</Link>}
 </section>;
}
