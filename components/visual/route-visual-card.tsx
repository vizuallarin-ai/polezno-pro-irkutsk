import { RecommendationMark } from "@/components/visual/recommendation-mark";
import Link from "next/link";
import Image from "next/image";
import {formatRussianText} from "@/lib/typography/russian";
import {cardPresentationForMedia,cardPresentationProps} from "@/lib/card-presentation";
import {routeCardPortrait} from "@/lib/route-card-cover-source";
import {R1_STATIC_ASSET} from "@/lib/route-geometry/r1-static-preview";
import type {ExperienceItem} from "@/lib/data/experiences";
import {experienceCardVisual} from "@/components/experiences/experience-card";
import styles from "./editorial-card.module.css";
import { Clock, MapPinned } from "lucide-react";
import type { Route } from "@/lib/data/routes";
import {
  ROUTE_DIFFICULTY_LABELS,
  ROUTE_FORMAT_LABELS,
} from "@/lib/data/routes";
import { ROUTE_CATEGORY_LABELS } from "@/types/map";
import { cn } from "@/lib/utils";
import { routeContactHref, CTA } from "@/lib/cta-constants";

function formatRouteDuration(minutes: number): string {
  if (minutes >= 240) return "полдня";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m === 0) return `${h} ч`;
  if (h > 0) return `${h} ч ${m} мин`;
  return `${m} мин`;
}

interface RouteVisualCardProps {
  route: Route;
  className?: string;
  coverAlt?: ExperienceItem["coverAlt"];
  coverCredit?: ExperienceItem["coverCredit"];
}

/** Related routes use the catalogue's admitted source, responsive frame and
 * portrait treatment, while retaining the existing link, copy and CTA.
 * Only narrow, already public credit fields enter from the server. */
export function RelatedRouteArtwork({route,coverAlt,coverCredit}:Omit<RouteVisualCardProps,"className">){
 const {media,credit,automaticMap}=experienceCardVisual({kind:"route",slug:route.slug,cover:route.coverImage,coverMedia:route.coverMedia,coverAlt:route.coverMedia?.alt||coverAlt,coverCredit});
 const mapPreview=!media&&automaticMap;
 const presentation=cardPresentationForMedia(media?.presentation,media?.id);
 const portrait=routeCardPortrait(media?.width,media?.height,Boolean(presentation));
 const artworkSize={width:media?.width||800,height:media?.height||600};
 return <figure className={styles.homeFigure}>
  <div className={styles.homeMedia} data-home-media={portrait?"portrait":media?"image":mapPreview?"route-map":"type"} {...cardPresentationProps(presentation)}>
   <Link href={"/map/"+route.slug} aria-label={"Открыть маршрут: "+route.title} className={styles.mediaLink}>
    {media?portrait?<div className={styles.portraitStrip}>
      <Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 45vw, 220px" className={styles.portraitThumb}/>
      <div className={styles.portraitNote}><span>Фото</span><strong>Маршрут</strong></div>
     </div>:<Image src={media.url} alt={media.alt||""} {...artworkSize} sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw"
      className={[styles.previewImage,presentation?styles.presentedImage:undefined].filter(Boolean).join(" ")}/>
     :mapPreview?<Image src={R1_STATIC_ASSET} alt="Карта района улицы Карла Маркса" width={1920} height={1160} unoptimized
       sizes="(max-width:600px) 90vw, (max-width:1000px) 45vw, 30vw" className={[styles.previewImage,styles.filledImage].join(" ")}/>
       :<div className={styles.typeVisual}><MapPinned size={30} aria-hidden="true"/><strong>Маршрут</strong></div>}
   </Link>
   {mapPreview&&<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={styles.mapCredit}>© OpenStreetMap contributors</a>}
   {media&&credit&&<div className="photo-credit-overlay">{credit}</div>}
  </div>
  {media?.caption&&<figcaption className={styles.homeCredit}>{formatRussianText(media.caption)}</figcaption>}
 </figure>;
}

export function RouteVisualCard({ route, className, coverAlt, coverCredit }: RouteVisualCardProps) {
  const meta = [
    formatRouteDuration(route.duration),
    ...(route.distance > 0 ? [`${route.distance} км`] : []),
    `${route.pointsCount} точек`,
    ROUTE_DIFFICULTY_LABELS[route.difficulty],
  ].join(" · ");

  return (
    <article className={cn("editorial-card group", className)}>
      <RelatedRouteArtwork route={route} coverAlt={coverAlt} coverCredit={coverCredit} />

      <div className="flex flex-col flex-1 pt-5 gap-3">
        <div>
          <p className="type-meta uppercase text-muted-foreground mb-2">
            {ROUTE_CATEGORY_LABELS[route.mapCategory]} ·{" "}
            {ROUTE_FORMAT_LABELS[route.format]}
            {route.type === "free" ? " · Бесплатно" : ""}
          </p>
          {route.recommended === true && <div className="mb-2"><RecommendationMark /></div>}
          <h2 className="type-h3 text-foreground text-balance group-hover:text-baikal transition-colors duration-200">
            <Link href={`/map/${route.slug}`}>{route.title}</Link>
          </h2>
        </div>

        <p className="type-body-sm text-muted-foreground leading-relaxed line-clamp-2 flex-1">
          {route.description}
        </p>

        <p className="type-meta text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <Clock size={11} aria-hidden />
            {meta}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
          <Link href={`/map/${route.slug}`} className="cta-ghost type-ui-label">
            Открыть маршрут
          </Link>
          {route.isGuidedAvailable !== false && <Link
            href={routeContactHref(route.slug, "route-card")}
            className="type-ui-label text-muted-foreground hover:text-foreground transition-colors duration-200 min-h-[44px] inline-flex items-center"
          >
            {CTA.guided.label}
          </Link>}
        </div>
      </div>
    </article>
  );
}
