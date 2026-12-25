import type { ReactNode } from "react";
import { ManagedText } from "@/components/cms/managed-text";
import { headingByDefault } from "@/lib/public-headings";
import { businessFaqForTask, isPassportPartnerContext } from "@/lib/passport-partnership";

export function BusinessFaq({taskType,heading}:{taskType?:string;heading:ReactNode}) {
 const partner=isPassportPartnerContext(taskType);
 return <section className="py-16 lg:py-20" aria-labelledby="business-faq-heading" data-business-faq={partner?"partner":"general"}>
  <div className="mx-auto max-w-3xl px-6 lg:px-8">
   <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">FAQ</p>
   <h2 id="business-faq-heading" className="type-section-title mb-10">{heading}</h2>
   <div className="flex flex-col divide-y divide-border border-y border-border">
    {businessFaqForTask(taskType).map(item=><details key={item.question} className="group py-5">
     <summary className="cursor-pointer text-sm font-medium list-none flex min-h-11 items-center justify-between gap-4">
      <ManagedText field={partner?undefined:headingByDefault("businesscopy","heading",item.question)} fallback={item.question}/>
      <span aria-hidden="true" className="text-muted-foreground group-open:rotate-45 motion-safe:transition-transform text-lg leading-none shrink-0">+</span>
     </summary>
     <p className="text-sm text-muted-foreground leading-relaxed mt-3 pr-8"><ManagedText field={partner?undefined:headingByDefault("businesscopy","subtitle",item.answer)} fallback={item.answer}/></p>
    </details>)}
   </div>
  </div>
 </section>;
}