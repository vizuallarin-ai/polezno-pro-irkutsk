import type { ReactNode } from "react";
import Link from "next/link";
import { formatEventPrice } from "@/lib/events/editorial";
import type { readEventRegistration } from "@/lib/events/registration-server";

type Context=NonNullable<Awaited<ReturnType<typeof readEventRegistration>>>;

/** Render the canonical server-resolved registration context at the form anchor.
 * No client-supplied title/date/price can replace it. */
export function EventRegistrationContext({event,eyebrow,introduction}:{event:Context;eyebrow?:ReactNode;introduction?:ReactNode}){
 const location=[event.venue,event.address].filter(Boolean).join(" · ");
 return <section className="mb-6 rounded-[var(--sh-radius-card-a)] border border-border bg-card p-5 sm:p-6" aria-labelledby="registration-event-title" data-event-registration-context>
  <p className="type-eyebrow text-muted-foreground mb-3">{eyebrow??"Запись на мероприятие"}</p>
  <h1 id="registration-event-title" className="type-section-title text-foreground leading-[1.14]! mb-3">{event.title}</h1>
  {introduction&&<p className="type-body text-muted-foreground mb-4">{introduction}</p>}
  <div className="grid gap-1.5 text-sm leading-relaxed">
   <p className="font-semibold text-baikal" data-event-registration-date>{event.dateLabel}</p>
   {location&&<p data-event-registration-place>{location}</p>}
   <p className="font-medium" data-event-registration-price>{formatEventPrice(event.price)||"Стоимость уточняется"}</p>
  </div>
  <Link href={"/events/"+encodeURIComponent(event.slug)} className="inline-flex min-h-11 items-center text-baikal underline underline-offset-4 mt-2" aria-label={"Подробнее о мероприятии: "+event.title}>Подробнее о мероприятии</Link>
  <p className="text-sm text-muted-foreground">Заявка не является подтверждением брони или оплатой.</p>
 </section>;
}
