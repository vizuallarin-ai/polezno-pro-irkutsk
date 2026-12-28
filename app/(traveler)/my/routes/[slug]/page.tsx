import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {TravelerDirectoryFrame} from "@/components/traveler/traveler-directory-frame";
import {travelerRouteDetail} from "@/lib/traveler/city-directory";
import {R1RouteExplorer} from "@/components/routes/r1-route-explorer";
import {RoutePointsList} from "@/components/routes/route-points-list";
import {LandmarkScheme} from "@/components/routes/landmark-scheme";
import {SaveControl} from "@/components/traveler/save-control";
import {ShareButton} from "@/components/ui/share-button";
import {formatWalkingDuration,formatRouteDistance} from "@/lib/route-geometry/format";
import {routeContactHref} from "@/lib/cta-constants";
import styles from "@/components/traveler/traveler-directory.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Маршрут | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function TravelerRouteDetail({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const route=await travelerRouteDetail(slug);if(!route)notFound();
 return <TravelerDirectoryFrame title={route.title} back="/my/routes" backLabel="Самостоятельные маршруты" description={route.description}>
  <article className={styles.detail}>
   <p className="type-meta">{[route.geometry?.durationMinutesMin?formatWalkingDuration(route.geometry.durationMinutesMin,route.geometry.durationMinutesMax):route.duration>0?formatWalkingDuration(route.duration,route.duration):"",route.geometry?.distanceMeters?formatRouteDistance(route.geometry.distanceMeters):route.distance>0?route.distance+" км":"",route.points.length?"Остановки: "+route.points.length:""].filter(Boolean).join(" · ")}</p>
   <SaveControl target={{kind:"route",id:String(route.id)}} myLabel="Мои сохранённые" extraAction={<ShareButton kind="route" slug={route.slug} title={route.title}/>}/>
   {route.fullDescription&&route.fullDescription!==route.description&&<p className={styles.body}>{route.fullDescription}</p>}
   {route.points.length>0?<section aria-label="Остановки маршрута"><h2 className="type-section-title mb-4">Остановки маршрута</h2>{route.slug==="sekrety-karla-marksa-chast-1"?<R1RouteExplorer route={route} travelerMode selfGuidedPassage="compact"/>:<><LandmarkScheme points={route.points}/><RoutePointsList points={route.points}/></>}</section>:<p role="status">Остановки маршрута пока не опубликованы.</p>}
   {route.isGuidedAvailable!==false&&<Link className="sh-button sh-button--secondary" href={routeContactHref(route.slug,"route-detail")}>Запросить прогулку с Алёной на сайте</Link>}
  </article>
 </TravelerDirectoryFrame>;
}
