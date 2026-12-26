import Link from "next/link";
import {Badge} from "@/components/ui/badge";
import {EditorialCard,EditorialCardAction,type EditorialCardMedia} from "@/components/visual/editorial-card";
import {PhotoCredit} from "@/components/visual/photo-credit";
import {withoutDuplicatePhotoByline} from "@/lib/photo-credit-caption";
import {exploreCategoryLabel} from "@/lib/explore-constants";
import {formatRussianText} from "@/lib/typography/russian";
import {calendarDateLabel,irkutskDay,parseEventInstant} from "@/lib/events/calendar";
import {getPhotoArtifactAttribution} from "@/lib/photo-artifact-attribution";
import {getPhotoLicenseHref} from "@/lib/photo-license";
import {publicMediaCreditUrl} from "@/lib/public-media-credit";
import type {ExploreMaterialView} from "@/lib/explore";
import type {PublicPhoto} from "@/types/photos";

export function MaterialVisualCard({material,media,photo,headingLevel=3}:{
 material:ExploreMaterialView;media?:EditorialCardMedia;photo?:PublicPhoto|null;headingLevel?:2|3;
}){
 const href="/explore/"+material.slug;
 const instant=parseEventInstant(material.publishedAt);
 const attribution=photo?getPhotoArtifactAttribution(photo.slug):undefined;
 const safePhoto=media&&photo?photo:null;
 const license=safePhoto?.rightsType==="licensed"?safePhoto.licenseText:undefined;
 return <EditorialCard kind="article" label="Материал" headingLevel={headingLevel}
  title={<Link href={href}>{formatRussianText(material.title)}</Link>}
  meta={<>
   <span>{exploreCategoryLabel(material.category)}</span>
   {material.authorName&&<span>{formatRussianText(material.authorName)}</span>}
   {material.readTime!=null&&material.readTime>0&&<span>{material.readTime} мин</span>}
   {material.isHiddenGem&&<Badge variant="ice">Неочевидное</Badge>}
  </>}
  media={media?{...media,caption:withoutDuplicatePhotoByline(media.caption,safePhoto?.authorName),alt:media.alt||safePhoto?.imageAlt||material.title}:undefined}
  credit={safePhoto?<PhotoCredit className="min-h-[44px] max-w-full" author={safePhoto.authorName} sourceLabel={safePhoto.sourceName}
   sourceUrl={publicMediaCreditUrl(safePhoto.sourceUrl)} license={license} licenseUrl={getPhotoLicenseHref(license)}
   reviewedOwnerPhoto={safePhoto.reviewedOwnerPhotoId&&media?{assetId:safePhoto.reviewedOwnerPhotoId,imageSrc:media.url}:undefined} photoTitle={attribution?.sourceTitle||safePhoto.title} modification={attribution?.modificationNote}/>:undefined}
  editorialDate={instant?<time dateTime={material.publishedAt}>Опубликовано: {calendarDateLabel(irkutskDay(instant.ms),false)}</time>:undefined}
  subtitle={material.subtitle?formatRussianText(material.subtitle):undefined}
  summary={material.excerpt?<span className="line-clamp-2">{formatRussianText(material.excerpt)}</span>:undefined}
  actions={<EditorialCardAction href={href} ariaLabel={"Читать: "+material.title}>Читать</EditorialCardAction>}
 />;
}
