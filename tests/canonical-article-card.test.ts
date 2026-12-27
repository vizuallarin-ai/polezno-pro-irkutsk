import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import "./register-css-module-stub.mjs";
Object.assign(globalThis,{React});
const {projectNativeArticleCard,safeFeedArticle,articleCardExcerpt}=await import("../lib/article-card-presentation");
const {FreshnessCard,HomeFreshness}=await import("../components/home/home-freshness");
const {MaterialVisualCard}=await import("../components/visual/material-visual-card");
const {ExploreMaterialCard}=await import("../components/explore/explore-material-card");
const {CardPhotoCredit,cardPhotoMatchesMedia,mergeCardCaptions,preserveCardPhotoFraming}=await import("../components/visual/card-photo-credit");
const {freshArticle}=await import("../lib/home-freshness/policy");
const {allowsNativeCardCover,exactNativeCardPhoto}=await import("../lib/card-photo-framing");
const {projectUpdate,parseUpdatesFilter}=await import("../lib/home-freshness/feed-policy");
const now=new Date("2026-12-27T04:00:00Z");
const native={id:19,slug:"real-story",title:"Настоящая история",excerpt:"Авторский анонс. ".repeat(30),subtitle:"Подзаголовок",category:"history",authorName:"Имя автора",readTime:4,isHiddenGem:true,status:"published",_status:"published",publishedAt:"2026-12-25T04:00:00Z",
 coverImage:{id:5,url:"/api/media/file/story.webp",filename:"story.webp",visibility:"public",caption:"Автор / источник",alt:"Настоящее фото",width:800,height:500},content:{private:"never project"},staffOnly:"SECRET"};
test("article source projection uses only canonical public preview fields and exact media ID",()=>{
 const data=projectNativeArticleCard(native)!;
 assert.equal(data.authorName,native.authorName);
 assert.equal(data.readTime,4);
 assert.equal(data.coverMediaId,"5");
 assert.equal(data.coverUrl,native.coverImage.url);
 assert.equal(data.excerpt,articleCardExcerpt(native.excerpt));
 assert.equal(articleCardExcerpt(data.excerpt),data.excerpt);
 assert(!JSON.stringify(data).includes("SECRET"));
 assert(!("content" in data));
 assert.equal(safeFeedArticle(data,"article:20","/explore/real-story"),undefined);
 assert.equal(safeFeedArticle(data,"article:19","/explore/wrong"),undefined);
 assert.equal(projectNativeArticleCard({...native,coverImage:{...native.coverImage,visibility:"private"}}),undefined);
});
test("source, home and archive use same native article presentation, retaining native publication separately from announcement",()=>{
 const card=freshArticle(native,now)!;
 assert(card?.articlePresentation);
 const result=projectUpdate({card,publicReady:true,publication:{value:native.publishedAt,precision:"instant"},taxonomy:{category:native.category}},parseUpdatesFilter({}),now)!;
 assert.deepEqual(result.item.articlePresentation,card.articlePresentation);
 const archive=FreshnessCard({item:result.item});
 assert.equal(archive.type,ExploreMaterialCard);assert.deepEqual(archive.props.material,card.articlePresentation);
 const home=HomeFreshness({cards:[card]});const leaf=home.props.children.props.children[0].props.children;
 const shown=leaf.type(leaf.props);
 assert.equal(shown.type,ExploreMaterialCard);assert.deepEqual(shown.props.material,archive.props.material);
 const source=MaterialVisualCard({material:card.articlePresentation!});
 const fromArchive=MaterialVisualCard({material:archive.props.material});
 assert.equal(source.props.summary,fromArchive.props.summary);
 assert.equal(source.props.subtitle,fromArchive.props.subtitle);
 assert.deepEqual(source.props.meta,fromArchive.props.meta);
 assert.equal(source.props.editorialDate.props.dateTime,native.publishedAt);
 const fallback=FreshnessCard({item:{...card,articlePresentation:undefined}});
 assert.equal(fallback.props.media,undefined);
});
test("native captions preserve both contextual description and actual media credit",()=>{
 assert.equal(mergeCardCaptions("Подпись места","Автор / CC BY-SA 4.0"),"Подпись места · Автор / CC BY-SA 4.0");
 assert.equal(mergeCardCaptions("Автор","Автор"),"Автор");
 assert.equal(mergeCardCaptions(null,undefined),undefined);
 const media={id:5,url:"/api/media/file/story.webp"};
 const photo={rightsType:"licensed",licenseText:"CC BY-SA 4.0",authorName:"Имя",sourceName:"Источник",title:"Фото",artifactAttribution:{sourceTitle:"Источник фото",modificationNote:"Точная подпись"}} as unknown as import("../types/photos").PublicPhoto;
 assert.equal(cardPhotoMatchesMedia(media,{...photo,originalImageUrl:media.url}),true);
 assert.equal(cardPhotoMatchesMedia(media,{...photo,originalImageUrl:"/api/media/file/replaced.webp"}),false);
 assert.equal(cardPhotoMatchesMedia({...media,id:undefined},{...photo,originalImageUrl:media.url}),false);
 const bound={photo:{...photo,originalImageUrl:media.url},mediaId:media.id,mediaUrl:media.url,canCover:true};
 assert.equal(preserveCardPhotoFraming(null,media),true);
 assert.equal(preserveCardPhotoFraming(bound,media),false);
 assert.equal(preserveCardPhotoFraming({...bound,canCover:false},media),true);
 assert.equal(preserveCardPhotoFraming({...bound,mediaId:6},media),true);
 assert.equal(preserveCardPhotoFraming({...bound,mediaUrl:"/api/media/file/replaced.webp"},media),true);
 const credit=CardPhotoCredit({photo,media});
 assert.equal(credit.props.photoTitle,"Источник фото");
 assert.equal(credit.props.modification,"Точная подпись");
 assert.equal(credit.props.author,"Имя");
});

test("new cover requires exact raw native rights, never display DTO defaults",()=>{
 const media={id:5,url:"/api/media/file/story.webp",filename:"story.webp",visibility:"public"};
 const row={id:9,slug:"real-photo",title:"Actual photo",category:"streets",photoType:"modern",status:"published",moderationStatus:"approved",permissionConfirmed:true,rightsType:"licensed",authorName:"Actual author",sourceName:"Confirmed source",sourceUrl:"https://example.com/photo",licenseText:"CC BY-SA 4.0",image:media} as unknown as import("../lib/photo-adapter").PhotoDoc;
 assert(exactNativeCardPhoto(row,5,media.url));
 assert(allowsNativeCardCover(row,5,media.url));
 assert(allowsNativeCardCover({...row,rightsType:"own_photo"},5,media.url));
 assert.equal(allowsNativeCardCover({...row,rightsType:"own_photo",authorName:undefined,sourceName:undefined},5,media.url),false);
 assert.equal(allowsNativeCardCover({...row,rightsType:"own_photo",authorName:"Actual author",sourceName:undefined},5,media.url),false);
 assert.equal(allowsNativeCardCover({...row,rightsType:"own_photo",authorName:undefined,sourceName:"Confirmed source"},5,media.url),false);
 assert.equal(allowsNativeCardCover({...row,rightsType:"own_photo",authorName:"unknown",sourceName:"Confirmed source"},5,media.url),false);
 for(const licenseText of ["CC BY 4.0","CC BY 4.0 - Creative Commons Attribution 4.0 International","CC BY-SA 4.0","CC BY-SA 4.0 - Creative Commons Attribution-Share Alike 4.0 International","CC BY 2.0","CC BY 2.0 - Creative Commons Attribution 2.0 Generic","https://creativecommons.org/licenses/by-sa/4.0/"])
  assert(allowsNativeCardCover({...row,licenseText},5,media.url),licenseText);
 for(const patch of [
  {permissionConfirmed:false},{permissionConfirmed:undefined},{rightsType:undefined},{rightsType:"unknown"},{rightsType:"user_permission"},
  {authorName:undefined},{authorName:"  "},{sourceUrl:undefined},{sourceUrl:"http://example.com/photo"},{sourceUrl:"javascript:bad"},
  {licenseText:undefined},{licenseText:"CC BY-ND 4.0"},{licenseText:"unknown CC BY 4.0"},{licenseText:"CC BY 4.0 (cropping prohibited)"},{licenseText:"CC BY-SA 4.0 custom restrictions"},{licenseText:"https://creativecommons.org/licenses/by/4.0/?custom=no-crop"},
  {status:"draft"},{moderationStatus:"pending"},
  {image:{...media,id:8}},{image:{...media,filename:"other.webp"}},{image:{...media,visibility:"private"}},{image:{...media,url:"/api/media/file/other.webp"}}
 ])assert.equal(allowsNativeCardCover({...row,...patch} as import("../lib/photo-adapter").PhotoDoc,5,media.url),false,JSON.stringify(patch));
 assert.equal(allowsNativeCardCover(row,6,media.url),false);
 assert.equal(allowsNativeCardCover(row,5,"/api/media/file/other.webp"),false);
 assert.equal(allowsNativeCardCover({...row,rightsType:"own_photo",permissionConfirmed:false},5,media.url),false);
});
