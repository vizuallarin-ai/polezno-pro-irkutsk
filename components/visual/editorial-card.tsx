import type {ReactNode} from "react";
import Image from "next/image";
import Link from "next/link";
import {BookOpen,CalendarDays,MapPinned,ArrowRight,ArrowUpRight} from "lucide-react";
import {sourceMarkImageStyle,type SourceMarkFrame} from "@/lib/press-source-mark-frame";
import {formatRussianText} from "@/lib/typography/russian";
import styles from "./editorial-card.module.css";

export type EditorialCardKind="event"|"press"|"route"|"article"|"excursion";
export type EditorialCardMedia={id?:number;url:string;alt?:string|null;width?:number|null;height?:number|null;caption?:string|null};
type EditorialCardProps={
 kind:EditorialCardKind;label:string;title:ReactNode;headingLevel?:2|3;id?:string;dataKey?:string;
 media?:EditorialCardMedia|null;sourceName?:string|null;sourceMark?:EditorialCardMedia|null;sourceMarkFrame?:SourceMarkFrame|null;
 editorialDate?:ReactNode;schedule?:ReactNode;meta?:ReactNode;subtitle?:ReactNode;summary?:ReactNode;facts?:ReactNode;
 credit?:ReactNode;actions:ReactNode;className?:string;
};
/** Shared list/preview foundation. Caller supplies only already-permitted visual
 * metadata and native destination actions; no content/readiness inference here. */
export function EditorialCard({kind,label,title,headingLevel=3,id,dataKey,media,sourceName,sourceMark,sourceMarkFrame,editorialDate,schedule,meta,subtitle,summary,facts,credit,actions,className}:EditorialCardProps){
 const Heading=headingLevel===2?"h2":"h3";
 const narrow=Boolean(media?.height&&media?.width&&media.height/media.width>.9);
 const poster=kind==="event"&&narrow;
 const portrait=narrow&&!poster;
 const Icon=kind==="event"?CalendarDays:kind==="route"||kind==="excursion"?MapPinned:BookOpen;
 const sourceVisual=sourceMark?.url?<span data-press-source-mark="circle" className={styles.sourceLogo} aria-hidden="true"><Image src={sourceMark.url} alt="" width={140} height={140} className="max-w-none" style={sourceMarkImageStyle(sourceMarkFrame??undefined,sourceMark)}/></span>:<span data-press-source-mark="circle" className={styles.sourceInitials} aria-hidden="true">{sourceName?.trim().split(/\s+/u).slice(0,2).map(word=>word[0]).join("").toUpperCase()}</span>;
 const artworkSize={width:media?.width||800,height:media?.height||600};
 return <article id={id} className={[styles.homeCard,className].filter(Boolean).join(" ")} data-editorial-card data-card-kind={kind} data-fresh-kind={dataKey?kind:undefined} data-fresh-key={dataKey}>
  <figure className={styles.homeFigure}>
   <div className={styles.homeMedia} data-home-media={poster?"poster":portrait?"portrait":media?"image":kind==="press"?"source":"type"}>
    {media?poster?<div className={styles.posterStrip}>
      <Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="150px" className={styles.posterThumb}/>
      <div className={styles.posterNote}><span>Афиша</span>{schedule&&<><strong>Дата события</strong>{schedule}</>}</div>
    </div>:portrait?<div className={styles.portraitStrip}>
      <Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 45vw, 220px" className={styles.portraitThumb}/>
      <div className={styles.portraitNote}>{kind==="press"&&sourceName&&sourceVisual}<span>Фотоматериал</span>{kind!=="press"&&<strong>{label}</strong>}</div>
    </div>:<Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={styles.previewImage}/>
    :kind==="press"?<div className={styles.outletVisual}>{sourceVisual}<strong>Источник публикации</strong></div>
    :<div className={styles.typeVisual}><Icon size={30} aria-hidden="true"/><strong>{label}</strong></div>}
   </div>
   {(media?.caption||credit)&&<figcaption className={styles.homeCredit}>{media?.caption&&formatRussianText(media.caption)}{credit}</figcaption>}
  </figure>
  <div className={styles.homeCopy}>
   <div className={styles.homeMeta}><span>{label}</span>{meta}{editorialDate&&<span className={styles.homeDate}>{editorialDate}</span>}</div>
   {schedule&&!poster&&<p className={styles.homeDate}>Дата события: {schedule}</p>}
   {sourceName&&<div className={styles.inlineSource}>{kind==="press"&&media&&!portrait&&sourceVisual}<p className={styles.homeSource}>{formatRussianText(sourceName)}</p></div>}
   <Heading className={styles.homeTitle}>{title}</Heading>
   {subtitle&&<p className={styles.homeSource}>{subtitle}</p>}
   {summary&&<p className={styles.homeSummary}>{summary}</p>}
   {facts&&<div className={styles.homeFacts}>{facts}</div>}
   <div className={styles.homeActions}>{actions}</div>
  </div>
 </article>;
}
export function EditorialCardAction({href,children,ariaLabel,external=false,primary=false}:{href:string;children:ReactNode;ariaLabel?:string;external?:boolean;primary?:boolean}){
 const className=primary?"sh-button sh-button--primary":styles.action;
 if(external)return <a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={ariaLabel}>{children}<ArrowUpRight size={14} aria-hidden="true"/></a>;
 return <Link href={href} className={className} aria-label={ariaLabel}>{children}<ArrowRight size={14} aria-hidden="true"/></Link>;
}
