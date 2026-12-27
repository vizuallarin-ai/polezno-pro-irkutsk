import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import { Suspense } from "react";
import {
  PHOTOS_PAGE_DESCRIPTION,
  PHOTOS_PAGE_TITLE,
} from "@/lib/photo-constants";
import { applyClientFilters,getPublishedPhotos } from "@/lib/photos";
import {readPublishedPhotoDay} from "@/lib/home-freshness/photo-day-server";
import {photoDayArchiveStatus,photoDayRetryHref,validPhotoDay} from "@/lib/home-freshness/photo-day";
import {calendarDateLabel,irkutskDay} from "@/lib/events/calendar";
import {PhotoGallery} from "@/components/photos/photo-gallery";
import {PhotoFiltersBar} from "@/components/photos/photo-filters";
import Link from "next/link";
import type { PhotoCategory, PhotoType } from "@/types/photos";
import { PhotosPageClient } from "@/components/photos/photos-page-client";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { PublicPageFrame } from "@/components/layout/public-page-frame";
import { robotsForContentPresence } from "@/lib/seo/robots-policy";

export async function generateMetadata({searchParams}:PageProps): Promise<Metadata> {
 if((await searchParams).publishedDay!==undefined)return sectionMetadata("/explore/photos",{title:PHOTOS_PAGE_TITLE,description:PHOTOS_PAGE_DESCRIPTION,alternates:{canonical:"/explore/photos"},robots:{index:false,follow:true}});
  const photos = await getPublishedPhotos();
  return sectionMetadata("/explore/photos", {
    title: PHOTOS_PAGE_TITLE,
    description: PHOTOS_PAGE_DESCRIPTION,
    alternates: { canonical: "/explore/photos" },
    robots: robotsForContentPresence(photos.length > 0),
  });
}

interface PageProps {
  searchParams: Promise<{
    category?: string;
    type?: string;
    year?: string;
    street?: string;
    author?: string;
    publishedDay?: string|string[];
  }>;
}

export default async function PhotosPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const category =
    params.category && params.category !== "all"
      ? (params.category as PhotoCategory)
      : undefined;
  const photoType =
    params.type === "old" || params.type === "modern"
      ? (params.type as PhotoType)
      : undefined;

  const filters={category:typeof category==="string"?category:"all" as const,photoType:photoType??"all" as const,year:typeof params.year==="string"?Number(params.year):undefined,street:typeof params.street==="string"?params.street:undefined,author:typeof params.author==="string"?params.author:undefined};
  if(params.publishedDay!==undefined){
    const now=new Date(),day=validPhotoDay(params.publishedDay)&&params.publishedDay<=irkutskDay(now)?params.publishedDay:null;
    const result=day?await readPublishedPhotoDay(day,now):null;
    const photos=result?.state==="ready"?applyClientFilters(result.photos,filters):[];
    const filtered=Boolean(filters.category!=="all"||filters.photoType!=="all"||filters.year||filters.street?.trim()||filters.author?.trim());
    const status=photoDayArchiveStatus(result,photos.length,filtered);
    return <PublicPageFrame kind="photo-archive"><section className="mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-8" data-photo-publication-day>
      <h1 className="type-page-title mb-5">Фотоархив Иркутска</h1>
      <div className="mb-6 flex flex-wrap items-center gap-3"><span className="type-meta">{day?`Опубликовано: ${calendarDateLabel(day)}`:"Неверная дата публикации"}</span><Link className="sh-button sh-button--secondary" href="/explore/photos">Показать все фотографии</Link></div>
      {result?.state==="ready"&&<Suspense><PhotoFiltersBar/></Suspense>}
      {status.count&&<p className="type-meta mt-5" data-photo-day-count>{status.count}</p>}
      {status.message&&<p role="status" className="mt-5" data-photo-day-state={result?.state??"invalid"}>{status.message}</p>}
      {day&&status.retry&&<a className="sh-button sh-button--secondary mt-4" href={photoDayRetryHref(day,params)}>Обновить подборку</a>}
      {photos.length>0&&<div className="mt-8"><PhotoGallery photos={photos}/></div>}
    </section></PublicPageFrame>;
  }
  const photos = await getPublishedPhotos(filters);

  const unfiltered = await getPublishedPhotos({ category: "all", photoType: "all" });
  const catalogEmpty = unfiltered.length === 0;

  return (
    <PublicPageFrame kind="photo-archive">
      <Suspense>
        <PhotosPageClient photos={photos} catalogEmpty={catalogEmpty} />
      </Suspense>
      <ContactCtaSection variant="photo" sourceType="photos" sourceBlock="photos-index" />
    </PublicPageFrame>
  );
}
