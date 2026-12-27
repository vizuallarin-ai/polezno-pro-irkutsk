import type {ExploreMaterialView} from "@/lib/explore";
import {catalogCardImageUrl} from "@/lib/catalog-card-media";
import {publicMediaSignal} from "@/lib/search/media";
import {isValidSlug} from "@/lib/slug";
import {formatRussianText} from "@/lib/typography/russian";

/** The only material fields needed for an editorial preview. Never pass body,
 * staff fields, hydrated records or relationship objects through the feed. */
export type ArticleCardMaterial = Pick<ExploreMaterialView,
 "id"|"slug"|"title"|"subtitle"|"excerpt"|"category"|"authorName"|"readTime"|"isHiddenGem"|"publishedAt"|"coverMediaId"|"coverUrl"|"source">;
const text=(v:unknown)=>typeof v==="string"&&v.trim()?v.trim():undefined;
const positive=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0?v:undefined;
const readTime=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>0?v:undefined;
const nativeId=(v:unknown)=>typeof v==="string"&&/^[1-9]\d{0,15}$/u.test(v)&&Number.isSafeInteger(Number(v))?v:undefined;
export function articleCardExcerpt(value:unknown):string {
 const s=text(value);if(!s)return "";
 const chars=Array.from(formatRussianText(s));
 return chars.length<=260||chars.length===261&&chars.at(-1)==="…"?chars.join(""):chars.slice(0,260).join("").trimEnd()+"…";
}
/** Invoke only for a native article already admitted anonymously by readiness. */
export function projectNativeArticleCard(row:Record<string,unknown>):ArticleCardMaterial|undefined {
 const id=positive(row.id),slug=text(row.slug),title=text(row.title);
 if(!id||!slug||!isValidSlug(slug)||!title)return;
 const media=publicMediaSignal(row.coverImage);
 // An explicit relationship is never replaced by an unrelated fallback.
 if(row.coverImage!=null&&!media)return;
 return {id:String(id),slug,title,excerpt:articleCardExcerpt(row.excerpt),category:text(row.category)||"",
  subtitle:text(row.subtitle),authorName:text(row.authorName)||text(row.author),readTime:readTime(row.readTime),
  isHiddenGem:row.isHiddenGem===true,publishedAt:text(row.publishedAt),
  coverMediaId:media?String(media.id):null,coverUrl:media?catalogCardImageUrl(media.url)??null:catalogCardImageUrl(row.coverUrl)??null,source:"cms"};
}
/** Independent archive whitelist. A card cannot borrow another article's data. */
export function safeFeedArticle(raw:unknown,key:string,href:string):ArticleCardMaterial|undefined {
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return;
 const r=raw as Record<string,unknown>,id=nativeId(r.id),slug=text(r.slug),title=text(r.title);
 if(!id||key!=="article:"+id||!slug||!isValidSlug(slug)||href!=="/explore/"+slug||!title||r.source!=="cms")return;
 const coverId=r.coverMediaId==null?null:nativeId(r.coverMediaId);
 if(r.coverMediaId!=null&&!coverId)return;
 return {id,slug,title,excerpt:articleCardExcerpt(r.excerpt),category:text(r.category)||"",
  subtitle:text(r.subtitle),authorName:text(r.authorName),readTime:readTime(r.readTime),
  isHiddenGem:r.isHiddenGem===true,publishedAt:text(r.publishedAt),
  coverMediaId:coverId??null,coverUrl:catalogCardImageUrl(r.coverUrl)??null,source:"cms"};
}
