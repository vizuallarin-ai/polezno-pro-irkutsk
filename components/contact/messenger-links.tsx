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

  return (
    <div
      className={cn(
        "flex gap-3 flex-wrap",
        layout === "column" && "flex-col items-start",
        className
      )}
    >
      {items.map((item) => {
        const analytics = leadAnalyticsProps(item.event, {
          sourceType,
          sourceBlock,
          cta: item.label,
        });
        const onClick = () =>
          trackLeadEvent(item.event, { sourceType, sourceBlock, cta: item.label });

        if (item.external) {
          return (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClick}
              {...analytics}
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--sh-radius-control-a)] border border-border bg-background/55 px-4 py-2 text-sm hover:bg-muted transition-colors"
              aria-label={item.label}
            >
              <MessageCircle size={14} aria-hidden />
              {item.label}
            </a>
          );
        }

        return (
          <a
            key={item.label}
            href={item.href}
            onClick={onClick}
            {...analytics}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--sh-radius-control-a)] border border-border bg-background/55 px-4 py-2 text-sm hover:bg-muted transition-colors"
          >
            {item.label}
          </a>
        );
      })}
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
        Форма на сайте
      </Link>
    </div>
  );
}
