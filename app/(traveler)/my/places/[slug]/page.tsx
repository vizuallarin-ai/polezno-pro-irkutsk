import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {PlaceDetail} from "@/components/places/place-detail";
import {travelerPlaces} from "@/lib/traveler/city-directory";
import {isCatalogSlug} from "@/lib/traveler/guest";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Место | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function TravelerPlaceDetail({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 if(!isCatalogSlug(slug))notFound();
 const admitted=await travelerPlaces();if(!admitted.some(place=>place.slug===slug))notFound();
 return <main><PlaceDetail slug={slug} travelerMode admittedPlaces={admitted}/></main>;
}
