import {isCatalogSlug,travelerHref} from "./guest";
import {isValidSlug} from "@/lib/slug";
import {isExploreCategorySlug} from "@/lib/explore-constants";
import {validPhotoDay} from "@/lib/home-freshness/photo-day";

/** Strict mapping of existing public card destinations only; never treat
 * arbitrary external URLs, queries or redirects as native app routes. */
export function travelerContentHref(value:string):string|null {
 const route=/^\/map\/([^/?#]+)$/.exec(value);
 if(route&&isCatalogSlug(route[1]))return travelerHref({kind:"route",slug:route[1]});
 const place=/^\/places\/([^/?#]+)$/.exec(value);
 if(place&&isCatalogSlug(place[1]))return travelerHref({kind:"place",slug:place[1]});
 const article=/^\/explore\/([^/?#]+)$/.exec(value);
 if(article&&isValidSlug(article[1])&&article[1]!=="photos"&&!isExploreCategorySlug(article[1]))return "/my/articles/"+article[1];
 const event=/^\/events\/([^/?#]+)$/.exec(value);
 if(event&&isValidSlug(event[1]))return "/my/events/"+event[1];
 const photo=/^\/explore\/photos\/([^/?#]+)$/.exec(value);
 if(photo&&isValidSlug(photo[1]))return "/my/photos/"+photo[1];
 const day=/^\/explore\/photos\?publishedDay=(\d{4}-\d{2}-\d{2})$/.exec(value);
 if(day&&validPhotoDay(day[1]))return "/my/photos?publishedDay="+day[1];
 const press=/^\/press#(press-[a-f0-9]{24})$/.exec(value);
 if(press)return "/my/press#"+press[1];
 return null;
}
