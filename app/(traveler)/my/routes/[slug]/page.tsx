import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {TravelerDirectoryFrame} from "@/components/traveler/traveler-directory-frame";
import {travelerRouteDetail} from "@/lib/traveler/city-directory";
import {R1RouteExplorer} from "@/components/routes/r1-route-explorer";
import {hasRouteAtlasExplorer} from "@/lib/route-geometry/route-atlas-presentation";
import {RoutePointsList} from "@/components/routes/route-points-list";
import {LandmarkScheme} from "@/components/routes/landmark-scheme";
import {SaveControl} from "@/components/traveler/save-control";
import {ShareButton} from "@/components/ui/share-button";
import {OfflineRouteDownload} from "@/components/routes/offline-route-download";
import {buildRouteOfflineSheet} from "@/lib/route-offline-sheet";
import {formatWalkingDuration,formatRouteDistance} from "@/lib/route-geometry/format";
import {routeContactHref} from "@/lib/cta-constants";
import {routeToExperience} from "@/lib/experiences";
import {routePassportIntro} from "@/lib/route-passport-stamps";
import {Badge} from "@/components/ui/badge";
import styles from "@/components/traveler/traveler-directory.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Маршрут | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function TravelerRouteDetail({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const route=await travelerRouteDetail(slug);if(!route)notFound();
 const experience=routeToExperience(route);const selfGuided=experience.isSelfGuided;
 const hasExplorer=selfGuided&&hasRouteAtlasExplorer(route);
 const offlineSheet=buildRouteOfflineSheet(route,true);
 const headerAction=selfGuided&&route.points.length>0?<a href="#route-points" className="sh-button sh-button--primary min-h-[44px]">{hasExplorer?"К карте и остановкам":"К остановкам"}</a>:undefined;
 return <TravelerDirectoryFrame title={route.title} back={selfGuided?"/my/routes":"/my#city"} backLabel={selfGuided?"Самостоятельные маршруты":"Карта и места"} description={routePassportIntro(route)} headerAction={headerAction}>
  <article className={styles.detail}>
   <div className={styles.actions}>{experience.badges.map((badge,index)=><Badge key={badge.label+index} variant={badge.variant}>{badge.label}</Badge>)}</div>
   {experience.priceLabel&&<p className="font-medium">{experience.priceLabel}</p>}
   {!selfGuided&&<p role="status">Самостоятельный формат пока недоступен.</p>}
   <p className="type-meta">{[route.geometry?.durationMinutesMin?formatWalkingDuration(route.geometry.durationMinutesMin,route.geometry.durationMinutesMax):route.duration>0?formatWalkingDuration(route.duration,route.duration):"",route.geometry?.distanceMeters?formatRouteDistance(route.geometry.distanceMeters):route.distance>0?route.distance+" км":"",route.points.length?"Остановки: "+route.points.length:""].filter(Boolean).join(" · ")}</p>
   <SaveControl target={{kind:"route",id:String(route.id)}} myLabel="Мои сохранённые" extraAction={<ShareButton kind="route" slug={route.slug} title={route.title}/>}/>
   {route.fullDescription&&route.fullDescription!==route.description&&<p className={styles.body}>{route.fullDescription}</p>}
   {route.points.length>0?<section aria-labelledby="route-points"><h2 id="route-points" tabIndex={-1} className="type-section-title mb-4 scroll-mt-24 w-fit max-w-full">Остановки маршрута</h2>{offlineSheet&&<div className="mb-4"><OfflineRouteDownload sheet={offlineSheet}/></div>}{hasExplorer?<R1RouteExplorer route={route} travelerMode selfGuidedPassage="compact"/>:<>{selfGuided&&<LandmarkScheme points={route.points} mapUnavailable/>}<RoutePointsList points={route.points}/></>}</section>:<p role="status">Остановки маршрута пока не опубликованы.</p>}
   {experience.isGuidedAvailable&&<div>{route.bookingDescription&&<p className="type-body mb-3">{route.bookingDescription}</p>}<Link className="sh-button sh-button--secondary" href={routeContactHref(route.slug,"route-detail")}>{route.bookingCta||"Запросить прогулку с Алёной"} на сайте</Link></div>}
  </article>
 </TravelerDirectoryFrame>;
}
