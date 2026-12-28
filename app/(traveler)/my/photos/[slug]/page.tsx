import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {PhotoDetailClient} from "@/components/photos/photo-detail-client";
import {TravelerDirectoryFrame} from "@/components/traveler/traveler-directory-frame";
import {readPublishedPhotoDayDetail} from "@/lib/home-freshness/photo-day-server";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Фотография | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function TravelerPhotoDetail({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const result=await readPublishedPhotoDayDetail(slug,new Date());
 if(result.state==="missing")notFound();
 if(result.state!=="ready")return <TravelerDirectoryFrame title="Фотография временно недоступна" back="/my/updates?type=photos" backLabel="К подборкам"><p role="status">Не удалось загрузить фотографию. Попробуйте снова при наличии связи.</p><a className="sh-button sh-button--secondary mt-4" href={"/my/photos/"+encodeURIComponent(slug)}>Повторить</a></TravelerDirectoryFrame>;
 return <main><PhotoDetailClient photo={result.photo} similar={[]} artifactAttribution={result.photo.artifactAttribution} travelerDay={result.day}/></main>;
}
