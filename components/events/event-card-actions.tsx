import { EditorialCardAction } from "@/components/visual/editorial-card";
import { eventRegistrationHref } from "@/lib/events/registration";
import { isValidSlug } from "@/lib/slug";

/** A registration CTA is an invitation to send an inquiry, not proof of seats.
 * The caller supplies the existing server-computed eligibility for the exact
 * native event. Every list surface uses the same guarded registration source. */
export function EventCardActions({href,title,registrationAvailable=false,siteDisclosure=false,detailHref}:{href:string;title:string;registrationAvailable?:boolean;siteDisclosure?:boolean;detailHref?:string}){
 const slug=href.startsWith("/events/")?href.slice("/events/".length):"";
 const register=registrationAvailable===true&&isValidSlug(slug);
 const leavesApp=siteDisclosure&&!detailHref;
 return <>
  <EditorialCardAction href={detailHref||href} primary ariaLabel={(leavesApp?"Подробнее на сайте: ":"Подробнее: ")+title}>{leavesApp?"Подробнее на сайте":"Подробнее"}</EditorialCardAction>
  {register&&<EditorialCardAction href={eventRegistrationHref(slug,"event-register-list")} ariaLabel={(siteDisclosure?"Записаться на сайте: ":"Записаться: ")+title}>{siteDisclosure?"Записаться на сайте":"Записаться"}</EditorialCardAction>}
 </>;
}
