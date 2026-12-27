import type {ReactNode} from "react";
import Image from "next/image";
import Link from "next/link";
import {BookOpen,MapPinned,ArrowRight} from "lucide-react";
import {sourceMarkImageStyle,type SourceMarkFrame} from "@/lib/press-source-mark-frame";
import {cardPresentationForMedia,cardPresentationProps,type CardPresentation} from "@/lib/card-presentation";
import {formatRussianText} from "@/lib/typography/russian";
import {R1_STATIC_ASSET} from "@/lib/route-geometry/r1-static-preview";
import styles from "./editorial-card.module.css";

export type EditorialCardKind="event"|"press"|"route"|"article"|"excursion"|"photo-day"|"place";
export type EditorialCardMedia={id?:number;url:string;alt?:string|null;width?:number|null;height?:number|null;caption?:string|null;presentation?:CardPresentation;preserveOriginal?:boolean};
type EditorialCardProps={
 kind:EditorialCardKind;label:string;title:ReactNode;headingLevel?:2|3;id?:string;dataKey?:string;
 media?:EditorialCardMedia|null;routeSlug?:string;sourceName?:string|null;sourceMark?:EditorialCardMedia|null;sourceMarkFrame?:SourceMarkFrame|null;
 editorialDate?:ReactNode;schedule?:ReactNode;meta?:ReactNode;subtitle?:ReactNode;summary?:ReactNode;facts?:ReactNode;
 credit?:ReactNode;actions:ReactNode;className?:string;
};
/** Shared source catalogue and homepage card shell. Press and event are
 * text-led previews; their existing native assets remain on detail/original
 * pages. Route, article and excursion retain their approved visual treatment. */
export function EditorialCard({kind,label,title,headingLevel=3,id,dataKey,media,routeSlug,sourceName,sourceMark,sourceMarkFrame,editorialDate,schedule,meta,subtitle,summary,facts,credit,actions,className}:EditorialCardProps){
 const Heading=headingLevel===2?"h2":"h3";
 const compactVisual=kind==="article"||kind==="place";
 const textLed=kind==="event"||kind==="press"||((kind==="place"||kind==="photo-day")&&!media);
 const mapPreview=kind==="route"&&!media&&routeSlug==="sekrety-karla-marksa-chast-1";
 const presentation=(kind==="route"||kind==="excursion"||compactVisual)?cardPresentationForMedia(media?.presentation,media?.id):undefined;
 const portrait=!compactVisual&&!presentation&&Boolean(media?.height&&media?.width&&media.height/media.width>.9);
 const Icon=kind==="route"||kind==="excursion"?MapPinned:BookOpen;
 const sourceVisual=sourceMark?.url?<span data-press-source-mark="circle" className={styles.sourceLogo} aria-hidden="true"><Image src={sourceMark.url} alt="" width={140} height={140} className="max-w-none" style={sourceMarkImageStyle(sourceMarkFrame??undefined,sourceMark)}/></span>:sourceName?<span data-press-source-mark="circle" className={styles.sourceInitials} aria-hidden="true">{sourceName.trim().split(/\s+/u).slice(0,2).map(word=>word[0]).join("").toUpperCase()}</span>:null;
 const artworkSize=compactVisual&&!(media?.width&&media?.height)?{fill:true as const}:{width:media?.width||800,height:media?.height||600};
 const metadata=<div className={styles.homeMeta}><span>{label}</span>{meta}{editorialDate&&<span className={styles.homeDate}>{editorialDate}</span>}</div>;
 return <article id={id} className={[styles.homeCard,textLed?styles.textCard:undefined,compactVisual?styles.compactVisual:undefined,className].filter(Boolean).join(" ")} data-editorial-card data-card-kind={kind} data-card-layout={textLed?"text":"visual"} data-fresh-kind={dataKey?kind:undefined} data-fresh-key={dataKey}>
  {!textLed&&<figure className={styles.homeFigure}>
   <div className={styles.homeMedia} data-home-media={portrait?"portrait":media?"image":mapPreview?"route-map":"type"} {...cardPresentationProps(presentation)}>
    {media?portrait?<div className={styles.portraitStrip}>
      <Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 45vw, 220px" className={styles.portraitThumb}/>
      <div className={styles.portraitNote}><span>Фото</span><strong>{label}</strong></div>
    </div>:<Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={[styles.previewImage,compactVisual&&!media.preserveOriginal?styles.filledImage:undefined,presentation?styles.presentedImage:undefined].filter(Boolean).join(" ")}/>
    :mapPreview?<><Image src={R1_STATIC_ASSET} alt="Карта района улицы Карла Маркса" width={1920} height={1160} unoptimized sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={styles.previewImage}/><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={styles.mapCredit}>© OpenStreetMap contributors</a></>:<div className={styles.typeVisual}><Icon size={30} aria-hidden="true"/><strong>{label}</strong></div>}
    {media&&credit&&<div className="photo-credit-overlay">{credit}</div>}
   </div>
   {(media?.caption||(!media&&credit))&&<figcaption className={styles.homeCredit}>{media?.caption&&formatRussianText(media.caption)}{!media&&credit}</figcaption>}
  </figure>}
  <div className={styles.homeCopy}>
   {kind==="press"?<div className={styles.pressMeta}>
    {sourceVisual}<div className={styles.pressMetaText}>{metadata}{sourceName&&<p className={styles.pressSource}>{formatRussianText(sourceName)}</p>}</div>
   </div>:<>{metadata}{sourceName&&<p className={styles.homeSource}>{formatRussianText(sourceName)}</p>}</>}
   {schedule&&<div className={kind==="event"?styles.eventSchedule:styles.homeDate} data-editorial-schedule>{schedule}</div>}
   <Heading className={[styles.homeTitle,compactVisual?"line-clamp-3":undefined].filter(Boolean).join(" ")}>{title}</Heading>
   {subtitle&&<p className={kind==="event"?styles.eventSubtitle:styles.homeSource}>{subtitle}</p>}
   {summary&&<p className={[styles.homeSummary,compactVisual?"line-clamp-3":undefined].filter(Boolean).join(" ")}>{summary}</p>}
   {facts&&<div className={styles.homeFacts}>{facts}</div>}
   <div className={styles.homeActions}>{actions}</div>
  </div>
 </article>;
}
export function EditorialCardAction({href,children,ariaLabel,external=false,primary=false}:{href:string;children:ReactNode;ariaLabel?:string;external?:boolean;primary?:boolean}){
 const className=[styles.action,primary&&styles.actionPrimary].filter(Boolean).join(" ");
 if(external)return <a href={href} target="_blank" rel="noopener noreferrer" className={className} data-card-action={primary?"primary":"default"} aria-label={ariaLabel}>{children}</a>;
 return <Link href={href} className={className} data-card-action={primary?"primary":"default"} aria-label={ariaLabel}>{children}<ArrowRight size={14} aria-hidden="true"/></Link>;
}
