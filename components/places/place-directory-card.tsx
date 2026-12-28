import { PLACE_CATEGORY_LABELS } from "@/lib/content-labels";
import type { PublicPlace } from "@/lib/route-place-source";
import { formatRussianText as ru } from "@/lib/typography/russian";
import { EditorialCard, EditorialCardAction, type EditorialCardMedia } from "@/components/visual/editorial-card";
import { CardPhotoCredit, cardPhotoMatchesMedia, getBoundCardPhoto, mergeCardCaptions, preserveCardPhotoFraming, type BoundCardPhoto } from "@/components/visual/card-photo-credit";


import {travelerHref} from "@/lib/traveler/guest";
type Props={place:PublicPlace;heading?:"h2"|"h3";travelerMode?:boolean};
function placeMedia(place:PublicPlace):EditorialCardMedia|undefined {
 const photo=place.photos[0],image=photo?.image;
 return image?{id:image.id,url:image.url,alt:image.alt||place.title,caption:mergeCardCaptions(photo.caption,image.caption)}:undefined;
}
/** Actual image lookup is server-only and checked against both its native ID
 * and normalized file URL. The public view never guesses author/rights. */
export async function PlaceDirectoryCard(props:Props){
 const media=placeMedia(props.place);
 const photo=await getBoundCardPhoto(media);
 return <PlaceDirectoryCardView {...props} media={media} photo={photo}/>;
}
/** A compact card of exact public data. Generic native types stay "Место". */
export function PlaceDirectoryCardView({place,heading="h2",media=placeMedia(place),photo=null,travelerMode=false}:Props&{media?:EditorialCardMedia;photo?:BoundCardPhoto|null}){
 const href=travelerMode?travelerHref({kind:"place",slug:place.slug}):"/places/"+encodeURIComponent(place.slug);
 const category=place.category&&place.category!=="sight"&&place.category!=="other"?PLACE_CATEGORY_LABELS[place.category]:undefined;
 const description=place.description?.trim()?place.description:undefined;
 const safePhoto=cardPhotoMatchesMedia(media,photo?.photo)?photo!.photo:null;
 return <EditorialCard kind="place" headingLevel={heading==="h2"?2:3} label={category||"Место"}
  title={ru(place.title)} media={media?{...media,preserveOriginal:preserveCardPhotoFraming(photo,media)}:undefined}
  credit={media&&safePhoto?<CardPhotoCredit photo={safePhoto} media={media}/>:undefined}
  summary={description?(place.descriptionVerbatim?description:ru(description)):undefined}
  facts={place.address?.trim()?<span>{ru(place.address)}</span>:undefined}
  actions={<EditorialCardAction href={href} ariaLabel={"Подробнее: "+place.title}>Подробнее</EditorialCardAction>}/>;
}
