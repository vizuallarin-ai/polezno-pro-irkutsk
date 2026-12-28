import type {Metadata} from "next";
import Link from "next/link";
import {travelerPlaces} from "@/lib/traveler/city-directory";
import {PlaceDirectoryCard} from "@/components/places/place-directory-card";
import {placeCatalogPage} from "@/lib/place-catalog-pagination";
import {TravelerDirectoryFrame,TravelerDirectoryUnavailable} from "@/components/traveler/traveler-directory-frame";
import styles from "@/components/traveler/traveler-directory.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Места Иркутска | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};
const href=(page:number)=>page===1?"/my/places":"/my/places?page="+page;
export default async function TravelerPlaces({searchParams}:{searchParams:Promise<{page?:string|string[]}>}){
 let places:Awaited<ReturnType<typeof travelerPlaces>>|null=null;try{places=await travelerPlaces();}catch{/* error never looks like empty */}
 const page=placeCatalogPage(places?.length??0,(await searchParams).page);
 return <TravelerDirectoryFrame title="Места Иркутска" description="Достопримечательности, адреса и городские истории.">
  {places===null?<TravelerDirectoryUnavailable href="/my/places"/>:places.length===0?<p role="status">Места пока не опубликованы.</p>:<><section aria-label="Достопримечательности" className={styles.grid}>{places.slice(page.start,page.end).map(place=><PlaceDirectoryCard key={place.id} place={place} travelerMode/>)}</section>{page.pages>1&&<nav aria-label="Страницы каталога" className={styles.paging}>{page.page>1&&<Link className="sh-button sh-button--secondary" href={href(page.page-1)}>Назад</Link>}<span>Страница {page.page} из {page.pages}</span>{page.page<page.pages&&<Link className="sh-button sh-button--secondary" href={href(page.page+1)}>Далее</Link>}</nav>}</>}
 </TravelerDirectoryFrame>;
}
