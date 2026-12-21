"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { primaryContactLinks } from "@/lib/contact-display";
import type { SiteContacts } from "@/lib/site-settings";
import { leadAnalyticsProps, trackLeadEvent } from "@/lib/analytics-events";

export function SiteFormLink({ className }: { className: string }) {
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
}

export function MessengerLinks({
  contact,
  sourceType = "cta_section",
  sourceBlock = "messengers",
  formHref,
  layout = "row",
  className,
}: MessengerLinksProps) {
  const items = primaryContactLinks(contact);

  function renderGroup(list: typeof items) {
    return list.map((item) => {
        const analytics = leadAnalyticsProps(item.event, { sourceType, sourceBlock, cta: item.label });
        return (
          <a
            key={item.label}
            href={item.href}
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noopener noreferrer" : undefined}
            onClick={() => trackLeadEvent(item.event, { sourceType, sourceBlock, cta: item.label })}
            {...analytics}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--sh-radius-control-a)] border border-border bg-background/55 px-4 py-2 text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {item.external && <MessageCircle size={14} aria-hidden />}
            {sourceType === "contact" && item.event === "phone_click" ? `Позвонить: ${item.label}` : item.label}
          </a>
        );
    });
  }

  const channels = items.filter((item) => item.label.startsWith("Канал "));
  const direct = items.filter((item) => !channels.includes(item));

  return (
    <div
      className={cn(
        "flex gap-3 flex-wrap",
        layout === "column" && "flex-col items-start",
        className
      )}
    >
      {renderGroup(sourceType === "contact" ? direct : items)}
      <Link
        href={formHref ?? (sourceType === "contact" ? "#lead-form" : "/contact#lead-form")}
        {...leadAnalyticsProps("cta_click", {
          sourceType,
          sourceBlock,
          cta: "form",
        })}
        onClick={() =>
          trackLeadEvent("cta_click", { sourceType, sourceBlock, cta: "form" })
        }
        className="inline-flex min-h-11 items-center gap-2 rounded-[var(--sh-radius-control-a)] border border-foreground bg-foreground px-4 py-2 text-sm text-primary-foreground hover:bg-foreground/90 transition-colors"
      >
        {sourceType === "contact" ? "Отправить заявку через форму" : "Форма на сайте"}
      </Link>
      {sourceType === "contact" && channels.length > 0 && (
        <div className="mt-1">
          <p className="mb-2 text-sm text-muted-foreground">Новости и анонсы проекта</p>
          <div className="flex flex-wrap gap-2">{renderGroup(channels)}</div>
        </div>
      )}
    </div>
  );
}
