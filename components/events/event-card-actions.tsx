import { EditorialCardAction } from "@/components/visual/editorial-card";
import { eventRegistrationHref } from "@/lib/events/registration";
import { isValidSlug } from "@/lib/slug";

/** A registration CTA is an invitation to send an inquiry, not proof of seats.
 * The caller supplies the existing server-computed eligibility for the exact
 * native event. Every list surface uses the same guarded registration source. */
export function EventCardActions({href,title,registrationAvailable=false}:{href:string;title:string;registrationAvailable?:boolean}){
 const slug=href.startsWith("/events/")?href.slice("/events/".length):"";
 const register=registrationAvailable===true&&isValidSlug(slug);
 return <>
  <EditorialCardAction href={href} primary ariaLabel={"Подробнее: "+title}>Подробнее</EditorialCardAction>
  {register&&<EditorialCardAction href={eventRegistrationHref(slug,"event-register-list")} ariaLabel={"Записаться: "+title}>Записаться</EditorialCardAction>}
 </>;
}
