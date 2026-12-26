import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { passportPartnerFormHref } from "@/lib/business-form-href";

export function PassportPartnershipEntry() {
 return <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1" data-passport-partner-entry>
  <Link href={passportPartnerFormHref("top")} className="sh-button sh-button--secondary max-w-full">Стать партнёром <ArrowRight size={15} data-ui-icon aria-hidden="true"/></Link>
  <span className="text-sm text-muted-foreground">Для организаций и рекомендаций интересных мест.</span>
 </div>;
}