import type {Metadata} from "next";
import Link from "next/link";
import {TravelerDirectoryFrame} from "@/components/traveler/traveler-directory-frame";
import {PhotoGallery} from "@/components/photos/photo-gallery";
import {readPublishedPhotoDay} from "@/lib/home-freshness/photo-day-server";
import {photoDayArchiveStatus,validPhotoDay} from "@/lib/home-freshness/photo-day";
import {calendarDateLabel,irkutskDay} from "@/lib/events/calendar";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Фотоархив | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function TravelerPhotos({searchParams}:{searchParams:Promise<{publishedDay?:string|string[]}>}){
 const {publishedDay}=await searchParams;
 const now=new Date();
 const day=validPhotoDay(publishedDay)&&publishedDay<=irkutskDay(now)?publishedDay:null;
 const result=day?await readPublishedPhotoDay(day,now):null;
 const photos=result?.state==="ready"?result.photos:[];
 const status=photoDayArchiveStatus(result,photos.length,false);
 return <TravelerDirectoryFrame title="Фотоархив Иркутска" back="/my/updates" backLabel="Актуальное" description="Подборки фотографий по дате публикации. Оригинальные снимки показаны целиком, без дополнительной обрезки.">
  <section data-traveler-photo-day>
   {day&&<p className="type-meta mb-3">Опубликовано: {calendarDateLabel(day)}</p>}
   {status.count&&<p className="type-meta mb-3" data-photo-day-count>{status.count}</p>}
   {status.message&&<p role="status" className="mb-4" data-photo-day-state={result?.state??"invalid"}>{day?status.message:"Выберите опубликованную подборку в фотоархиве обновлений."}</p>}
   <div className="flex flex-wrap gap-3 mb-5">
    <Link href="/my/updates?type=photos" className="sh-button sh-button--secondary" prefetch={false}>К подборкам фотоархива</Link>
    {status.retry&&day&&<a href={"/my/photos?publishedDay="+encodeURIComponent(day)} className="sh-button sh-button--secondary">Обновить подборку</a>}
   </div>
   {photos.length>0&&<PhotoGallery photos={photos} travelerMode/>}
  </section>
 </TravelerDirectoryFrame>;
}
