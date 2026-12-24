"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { primaryContactLinks } from "@/lib/contact-display";
import { socialContactLinks, type SocialContactLink } from "@/lib/social-contact";
import { SocialIconLink } from "./social-icon-link";
import type { SiteContacts } from "@/lib/site-settings";
import { leadAnalyticsProps, trackLeadEvent } from "@/lib/analytics-events";

export function SiteFormLink({ className }: { className?: string }) {
  const path = usePathname();
  const href = path === "/contact" ? "#lead-form" : path === "/business" ? "#business-form" : "/contact#lead-form";
  return <Link href={href} className={className}>Форма на сайте</Link>;
}

interface MessengerLinksProps {
  contact: SiteContacts;
  sourceType?: string;
  sourceBlock?: string;
  formHref?: string;
  layout?: "row" | "column";
  className?: string;
  socialDisclaimer?: string;
}

export function MessengerLinks({
  contact, sourceType = "cta_section", sourceBlock = "messengers", formHref,
  layout = "row", className, socialDisclaimer,
}: MessengerLinksProps) {
  const phone = primaryContactLinks(contact).find((item) => item.event === "phone_click");
  const isContact = sourceType === "contact";
  const { direct, channels } = socialContactLinks(contact, isContact);
  function renderSocial(list: SocialContactLink[]) {
    return list.map(({ href, brand, label }) => (
      <SocialIconLink key={brand} href={href} brand={brand}
        {...leadAnalyticsProps("messenger_click", { sourceType, sourceBlock, cta: label })}
        onClick={() => trackLeadEvent("messenger_click", { sourceType, sourceBlock, cta: label })}
      />
    ));
  }
  return (
    <div className={cn("flex flex-wrap gap-3 items-start", layout === "column" && "flex-col", className)}>
      {(phone || direct.length > 0) && <div className="flex flex-wrap items-center gap-2">
        {phone && <a href={phone.href}
          {...leadAnalyticsProps("phone_click", { sourceType, sourceBlock, cta: phone.label })}
          onClick={() => trackLeadEvent("phone_click", { sourceType, sourceBlock, cta: phone.label })}
          className="inline-flex min-h-12 items-center rounded-[var(--sh-radius-control)] border border-border bg-background/55 px-4 py-2 text-sm transition-colors hover:bg-muted"
        >{isContact ? `Позвонить: ${phone.label}` : phone.label}</a>}
        {renderSocial(direct)}
      </div>}
      <Link href={formHref ?? (isContact ? "#lead-form" : "/contact#lead-form")}
        {...leadAnalyticsProps("cta_click", { sourceType, sourceBlock, cta: "form" })}
        onClick={() => trackLeadEvent("cta_click", { sourceType, sourceBlock, cta: "form" })}
        className="inline-flex min-h-12 items-center rounded-[var(--sh-radius-control)] border border-foreground bg-foreground px-4 py-2 text-sm text-primary-foreground hover:bg-foreground/90 transition-colors"
      >{isContact ? "Отправить заявку через форму" : "Форма на сайте"}</Link>
      {channels.length > 0 && (
        <div className="basis-full mt-1">
          <p className="mb-2 text-sm text-muted-foreground">Новости и анонсы проекта</p>
          <div className="flex flex-wrap gap-2">{renderSocial(channels)}</div>
          {isContact && channels.some(({ brand }) => brand === "instagram") && (
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground">{socialDisclaimer ||
              "* Instagram принадлежит компании Meta, признанной экстремистской организацией и запрещённой в РФ."}</p>
          )}
        </div>
      )}
    </div>
  );
}
