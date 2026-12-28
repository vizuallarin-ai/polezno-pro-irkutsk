import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {TravelerDirectoryFrame} from "@/components/traveler/traveler-directory-frame";
import {travelerArticleDetail} from "@/lib/traveler/article-event";
import {LexicalContent} from "@/components/cms/lexical-content";
import {CityImage} from "@/components/visual/city-image";
import {CardPhotoCredit} from "@/components/visual/card-photo-credit";
import {withoutDuplicatePhotoByline} from "@/lib/photo-credit-caption";
import {isValidSlug} from "@/lib/slug";
import {travelerHref} from "@/lib/traveler/guest";
import {exploreCategoryLabel} from "@/lib/explore-constants";
import {calendarDateLabel,irkutskDay,parseEventInstant} from "@/lib/events/calendar";
import styles from "@/components/traveler/traveler-content-detail.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Статья | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function TravelerArticlePage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const detail=await travelerArticleDetail(slug);if(!detail)notFound();
 const {article,cover}=detail;
 const publication=parseEventInstant(article.publishedAt);
 const caption=cover?withoutDuplicatePhotoByline(cover.media.caption,cover.photo?.authorName):undefined;
 return <TravelerDirectoryFrame title={article.title} back="/my/updates" backLabel="К актуальному" description={article.subtitle}>
  <article className={styles.article}>
   <p className="type-meta">{[exploreCategoryLabel(article.category),article.readTime&&article.readTime>0?article.readTime+" мин чтения":"",article.authorName,publication?"Опубликовано: "+calendarDateLabel(irkutskDay(publication.ms)):""].filter(Boolean).join(" · ")}</p>
   {article.excerpt&&<p className={styles.lead}>{article.excerpt}</p>}
   {cover&&<div className={styles.cover}>
    <div className={styles.image}>
     <CityImage src={cover.media.url} alt={cover.photo?.imageAlt||cover.media.alt||article.title}
      aspectRatio="16/9" rounded priority showPlaceholder={false}
      editorialCrop={cover.canCover?article.editorialCrop:undefined}
      imageClassName={cover.canCover?undefined:"object-contain!"} sizes="(max-width: 760px) 100vw, 760px"/>
     {cover.photo&&<div className="photo-credit-overlay"><CardPhotoCredit photo={cover.photo} media={cover.media}/></div>}
    </div>
    {caption&&<p className={styles.caption}>{caption}</p>}
   </div>}
   {article.content&&<><p className={styles.linkNote}>Ссылки из авторского текста могут открывать страницы сайта или внешние источники.</p>
    <LexicalContent data={article.content as never} className="prose-editorial e5-article-body text-foreground"/>
   </>}
   {article.relatedRoute&&isValidSlug(article.relatedRoute.slug)&&<section className={styles.related} aria-label="Связанный маршрут">
     <h2 className="type-section-title">Связанный маршрут</h2>
     <Link href={travelerHref({kind:"route",slug:article.relatedRoute.slug})} className="sh-button sh-button--secondary">{article.relatedRoute.title}</Link>
   </section>}
  </article>
 </TravelerDirectoryFrame>;
}
