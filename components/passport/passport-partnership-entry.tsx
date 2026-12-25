import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { passportPartnerFormHref } from "@/lib/business-form-href";

export function PassportPartnershipEntry() {
 return <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1" data-passport-partner-entry>
  <Link href={passportPartnerFormHref("top")} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-baikal underline underline-offset-4">Стать партнёром <ArrowRight size={15} aria-hidden="true"/></Link>
  <span className="text-sm text-muted-foreground">Для организаций и рекомендаций интересных мест.</span>
 </div>;
}