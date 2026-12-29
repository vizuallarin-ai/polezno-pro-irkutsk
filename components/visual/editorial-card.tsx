import type {ReactNode} from "react";
import Image from "next/image";
import Link from "next/link";
import {BookOpen,MapPinned} from "lucide-react";
import {sourceMarkImageStyle,type SourceMarkFrame} from "@/lib/press-source-mark-frame";
import {cardPresentationForMedia,cardPresentationProps,type CardPresentation} from "@/lib/card-presentation";
import {photoDayVisualMode,type PhotoDayFrame} from "@/lib/photo-day-card-framing";
import {formatRussianText} from "@/lib/typography/russian";
import {R1_STATIC_ASSET,hasR1RouteCardFallback} from "@/lib/route-geometry/r1-static-preview";
import {routeCardPortrait} from "@/lib/route-card-cover-source";
import styles from "./editorial-card.module.css";

export type EditorialCardKind="event"|"press"|"route"|"article"|"excursion"|"photo-day"|"place"|"partner";
export type EditorialCardMedia={id?:number;url:string;alt?:string|null;width?:number|null;height?:number|null;caption?:string|null;presentation?:CardPresentation;preserveOriginal?:boolean;photoDayFrame?:PhotoDayFrame};
type EditorialCardProps={
 kind:EditorialCardKind;label:string;title:ReactNode;headingLevel?:2|3;id?:string;dataKey?:string;partnerCatalogCard?:true;
 media?:EditorialCardMedia|null;routeSlug?:string;sourceName?:string|null;sourceMark?:EditorialCardMedia|null;sourceMarkFrame?:SourceMarkFrame|null;
 editorialDate?:ReactNode;schedule?:ReactNode;meta?:ReactNode;subtitle?:ReactNode;summary?:ReactNode;facts?:ReactNode;
 credit?:ReactNode;actions:ReactNode;className?:string;
};
/** Shared source catalogue and homepage card shell. Press and event are
 * text-led previews; their existing native assets remain on detail/original
 * pages. Route, article and excursion retain their approved visual treatment. */
export function EditorialCard({kind,label,title,headingLevel=3,id,dataKey,partnerCatalogCard,media,routeSlug,sourceName,sourceMark,sourceMarkFrame,editorialDate,schedule,meta,subtitle,summary,facts,credit,actions,className}:EditorialCardProps){
 const Heading=headingLevel===2?"h2":"h3";
 const compactVisual=kind==="article"||kind==="place";
 const photoDay=kind==="photo-day";
 const photoDayVisual=photoDay&&credit&&media?photoDayVisualMode(media):undefined;
 const textLed=kind==="event"||kind==="press"||kind==="partner"||kind==="place"&&!media||photoDay&&!photoDayVisual;
 const mapPreview=kind==="route"&&!media&&hasR1RouteCardFallback(routeSlug);
 const presentation=(kind==="route"||kind==="excursion")?cardPresentationForMedia(media?.presentation,media?.id):undefined;
 // Photo-day exact originals need no crop. Unproven or unfit geometry is
 // text-led, not a generic portrait strip, placeholder or empty media bars.
 const photoDayCrop=photoDayVisual==="cover";
 const portrait=!photoDay&&!compactVisual&&routeCardPortrait(media?.width,media?.height,Boolean(presentation));
 const Icon=kind==="route"||kind==="excursion"?MapPinned:BookOpen;
 const sourceVisual=sourceMark?.url?<span data-press-source-mark="circle" className={styles.sourceLogo} aria-hidden="true"><Image src={sourceMark.url} alt="" width={140} height={140} className="max-w-none" style={sourceMarkImageStyle(sourceMarkFrame??undefined,sourceMark)}/></span>:sourceName?<span data-press-source-mark="circle" className={styles.sourceInitials} aria-hidden="true">{sourceName.trim().split(/\s+/u).slice(0,2).map(word=>word[0]).join("").toUpperCase()}</span>:null;
 const artworkSize=compactVisual&&!(media?.width&&media?.height)?{fill:true as const}:{width:media?.width||800,height:media?.height||600};
 const metadata=<div className={styles.homeMeta}><span>{label}</span>{meta}{editorialDate&&<span className={styles.homeDate}>{editorialDate}</span>}</div>;
 return <article id={id} className={[styles.homeCard,textLed?styles.textCard:undefined,compactVisual?styles.compactVisual:undefined,className].filter(Boolean).join(" ")} data-editorial-card data-partner-catalog-card={kind==="partner"&&partnerCatalogCard===true?true:undefined} data-card-kind={kind} data-card-layout={textLed?"text":"visual"} data-fresh-kind={dataKey?kind:undefined} data-fresh-key={dataKey}>
  {!textLed&&<figure className={styles.homeFigure}>
   <div className={styles.homeMedia} data-home-media={portrait?"portrait":media?"image":mapPreview?"route-map":"type"} data-photo-day-framing={photoDayVisual} {...cardPresentationProps(presentation)}>
    {media?photoDay?<div className={styles.photoDayArtwork}>
      <Image src={media.url} alt={media.alt||""} fill sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={[styles.previewImage,photoDayCrop?styles.filledImage:undefined].filter(Boolean).join(" ")}/>
    </div>:portrait?<div className={styles.portraitStrip}>
      <Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 45vw, 220px" className={styles.portraitThumb}/>
      <div className={styles.portraitNote}><span>Фото</span><strong>{label}</strong></div>
    </div>:<Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={[styles.previewImage,compactVisual&&!media.preserveOriginal?styles.filledImage:undefined,presentation?styles.presentedImage:undefined].filter(Boolean).join(" ")}/>
    :mapPreview?<><Image src={R1_STATIC_ASSET} alt="Карта района улицы Карла Маркса" width={1920} height={1160} unoptimized sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={[styles.previewImage,styles.filledImage].join(" ")}/><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={styles.mapCredit}>© OpenStreetMap contributors</a></>:<div className={styles.typeVisual}><Icon size={30} aria-hidden="true"/><strong>{label}</strong></div>}
    {media&&credit&&<div className="photo-credit-overlay">{credit}</div>}
   </div>
   {(media?.caption||photoDayCrop||(!media&&credit))&&<figcaption className={styles.homeCredit}>{media?.caption&&formatRussianText(media.caption)}{photoDayCrop&&<span className={styles.photoDayCropNote} data-photo-day-crop-note>{formatRussianText("\u041a\u0430\u0434\u0440\u0438\u0440\u043e\u0432\u0430\u043d\u043e \u0434\u043b\u044f \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438. \u041f\u043e\u043b\u043d\u044b\u0439 \u0441\u043d\u0438\u043c\u043e\u043a \u0432 \u0444\u043e\u0442\u043e\u0430\u0440\u0445\u0438\u0432\u0435.")}</span>}{!media&&credit}</figcaption>}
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
export function EditorialCardAction({href,children,ariaLabel,external=false,primary=false,prefetch}:{href:string;children:ReactNode;ariaLabel?:string;external?:boolean;primary?:boolean;prefetch?:boolean}){
 const className=[styles.action,primary&&styles.actionPrimary].filter(Boolean).join(" ");
 if(external)return <a href={href} target="_blank" rel="noopener noreferrer" className={className} data-card-action={primary?"primary":"default"} aria-label={ariaLabel}>{children}</a>;
 return <Link href={href} prefetch={prefetch} className={className} data-card-action={primary?"primary":"default"} aria-label={ariaLabel}>{children}</Link>;
}
