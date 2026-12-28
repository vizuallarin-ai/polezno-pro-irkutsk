import Link from "next/link";
import type {ReactNode} from "react";
import {Badge} from "@/components/ui/badge";
import {EditorialCard,EditorialCardAction,type EditorialCardMedia} from "@/components/visual/editorial-card";
import {CardPhotoCredit,cardPhotoMatchesMedia,preserveCardPhotoFraming,type BoundCardPhoto} from "@/components/visual/card-photo-credit";
import {withoutDuplicatePhotoByline} from "@/lib/photo-credit-caption";
import {exploreCategoryLabel} from "@/lib/explore-constants";
import {formatRussianText} from "@/lib/typography/russian";
import {calendarDateLabel,irkutskDay,parseEventInstant} from "@/lib/events/calendar";
import {articleCardExcerpt,type ArticleCardMaterial} from "@/lib/article-card-presentation";


export function MaterialVisualCard({material,media,photo,headingLevel=3,dataKey,contextMeta,contextDate,siteDisclosure=false,detailHref}:{
 material:ArticleCardMaterial;media?:EditorialCardMedia;photo?:BoundCardPhoto|null;headingLevel?:2|3;
 dataKey?:string;contextMeta?:ReactNode;contextDate?:ReactNode;siteDisclosure?:boolean;detailHref?:string;
}){
 const href=detailHref||"/explore/"+material.slug;
 const leavesApp=siteDisclosure&&!detailHref;
 const instant=parseEventInstant(material.publishedAt);
 const safePhoto=cardPhotoMatchesMedia(media,photo?.photo)?photo!.photo:null;
 return <EditorialCard kind="article" label="Материал" headingLevel={headingLevel} dataKey={dataKey}
  title={leavesApp?formatRussianText(material.title):<Link href={href}>{formatRussianText(material.title)}</Link>}
  meta={<>
   <span>{exploreCategoryLabel(material.category)}</span>
   {material.authorName&&<span>{formatRussianText(material.authorName)}</span>}
   {material.readTime!=null&&material.readTime>0&&<span>{material.readTime} мин</span>}
   {material.isHiddenGem&&<Badge variant="ice">Неочевидное</Badge>}
   {contextMeta}{contextDate}
  </>}
  media={media?{...media,preserveOriginal:preserveCardPhotoFraming(photo??null,media),caption:withoutDuplicatePhotoByline(media.caption,safePhoto?.authorName),alt:media.alt||safePhoto?.imageAlt||material.title}:undefined}
  credit={media&&safePhoto?<CardPhotoCredit photo={safePhoto} media={media}/>:undefined}
  editorialDate={instant?<time dateTime={material.publishedAt}>Опубликовано: {calendarDateLabel(irkutskDay(instant.ms),false)}</time>:undefined}
  subtitle={material.subtitle?formatRussianText(material.subtitle):undefined}
  summary={articleCardExcerpt(material.excerpt)||undefined}
  actions={<EditorialCardAction href={href} ariaLabel={leavesApp?"Читать на сайте: "+material.title:"Читать: "+material.title}>{leavesApp?"Читать на сайте":"Читать"}</EditorialCardAction>}
 />;
}
