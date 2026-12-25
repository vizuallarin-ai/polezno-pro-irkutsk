import {MaterialVisualCard} from "@/components/visual/material-visual-card";
import type {ExploreMaterialView} from "@/lib/explore";
import {getPhotoByMediaId} from "@/lib/photos";
import {getCatalogArticleMedia} from "@/lib/catalog-article-media.server";
import {catalogCardImageUrl} from "@/lib/catalog-card-media";

export async function ExploreMaterialCard({material,headingLevel=3}:{material:ExploreMaterialView;headingLevel?:2|3}){
 const media=await getCatalogArticleMedia(material);
 const photo=media?.id?await getPhotoByMediaId(String(media.id)):null;
 // Attribution is allowed only for the exact public image that is rendered.
 const matching=photo&&catalogCardImageUrl(photo.originalImageUrl)===media?.url?photo:null;
 return <MaterialVisualCard material={material} media={media} photo={matching} headingLevel={headingLevel}/>;
}

