import type {Metadata} from "next";
import Link from "next/link";
import {travelerRoutes} from "@/lib/traveler/city-directory";
import {travelerHref} from "@/lib/traveler/guest";
import {routeToExperience} from "@/lib/experiences";
import {placeCatalogPage} from "@/lib/place-catalog-pagination";
import {ExperienceCard} from "@/components/experiences/experience-card";
import {TravelerDirectoryFrame,TravelerDirectoryUnavailable} from "@/components/traveler/traveler-directory-frame";
import styles from "@/components/traveler/traveler-directory.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Самостоятельные маршруты | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};
const href=(page:number)=>page===1?"/my/routes":"/my/routes?page="+page;
export default async function TravelerRoutes({searchParams}:{searchParams:Promise<{page?:string|string[]}>}){
 let routes:Awaited<ReturnType<typeof travelerRoutes>>|null=null;try{routes=(await travelerRoutes()).filter(route=>route.isSelfGuided!==false);}catch{/* error never looks like empty */}
 const page=placeCatalogPage(routes?.length??0,(await searchParams).page);
 return <TravelerDirectoryFrame title="Самостоятельные маршруты" description="Прогулки в своём темпе и остановки для знакомства с городом.">
  {routes===null?<TravelerDirectoryUnavailable href="/my/routes"/>:routes.length===0?<p role="status">Самостоятельные маршруты пока не опубликованы.</p>:<><section aria-label="Маршруты" className={styles.grid}>{routes.slice(page.start,page.end).map(route=><ExperienceCard key={route.id} experience={{...routeToExperience(route),href:travelerHref({kind:"route",slug:route.slug})}} travelerMode/>)}</section>{page.pages>1&&<nav aria-label="Страницы маршрутов" className={styles.paging}>{page.page>1&&<Link className="sh-button sh-button--secondary" href={href(page.page-1)}>Назад</Link>}<span>Страница {page.page} из {page.pages}</span>{page.page<page.pages&&<Link className="sh-button sh-button--secondary" href={href(page.page+1)}>Далее</Link>}</nav>}</>}
 </TravelerDirectoryFrame>;
}
