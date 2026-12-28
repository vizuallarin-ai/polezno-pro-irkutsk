import {MaterialVisualCard} from "@/components/visual/material-visual-card";
import type {ReactNode} from "react";
import type {ArticleCardMaterial} from "@/lib/article-card-presentation";
import {getBoundCardPhoto} from "@/components/visual/card-photo-credit";
import {getCatalogArticleMedia} from "@/lib/catalog-article-media.server";


export async function ExploreMaterialCard({material,headingLevel=3,dataKey,contextMeta,contextDate,siteDisclosure=false,detailHref}:{material:ArticleCardMaterial;headingLevel?:2|3;dataKey?:string;contextMeta?:ReactNode;contextDate?:ReactNode;siteDisclosure?:boolean;detailHref?:string}){
 const media=await getCatalogArticleMedia(material);
 const matching=await getBoundCardPhoto(media);
 return <MaterialVisualCard material={material} media={media} photo={matching} headingLevel={headingLevel} dataKey={dataKey} contextMeta={contextMeta} contextDate={contextDate} siteDisclosure={siteDisclosure} detailHref={detailHref}/>;
}
