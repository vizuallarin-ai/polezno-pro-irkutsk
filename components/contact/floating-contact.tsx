"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useActionFormInViewport } from "@/components/layout/use-action-form-viewport";
import Link from "next/link";
import { MessageCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { primaryContactLinks } from "@/lib/contact-display";
import { SocialIconLink } from "./social-icon-link";
import floatStyles from "@/components/layout/floating-controls.module.css";
import { socialContactLinks, type SocialContactLink } from "@/lib/social-contact";
import type { SiteContacts } from "@/lib/site-settings";
import { leadAnalyticsProps, trackLeadEvent } from "@/lib/analytics-events";

interface FloatingContactProps {
  contact: SiteContacts;
  label?: string;
}

export function FloatingContact({
  contact,
  label = "Связаться",
}: FloatingContactProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const floatingRef = useRef<HTMLDivElement>(null);
  const formCovered = useActionFormInViewport(pathname);
  const available = visible && !formCovered;

  const isMapPage = pathname === "/map" || pathname.startsWith("/map/");
  const isContactPage = pathname === "/contact";

  useEffect(() => {
    const onScroll = () => {
      const covered = Array.from(document.querySelectorAll("[data-contact-options], footer.sh-site-footer"))
        .some((section) => {
          const { top, bottom } = section.getBoundingClientRect();
          return top < window.innerHeight && bottom > window.innerHeight - 100;
        });
      // The privacy choice is an actual control, not a decorative footer. Hide
      // the floating panel only when its occupied box would intercept it.
      const floating = floatingRef.current?.getBoundingClientRect();
      const analyticsCovered = Boolean(floating && Array.from(
        document.querySelectorAll<HTMLElement>("#analytics-preferences :is(button, a[href])")
      ).some((control) => {
        const rect = control.getBoundingClientRect();
        const margin = 10;
        return rect.bottom > 0 && rect.top < window.innerHeight &&
          floating.left - margin < rect.right && floating.right + margin > rect.left &&
          floating.top - margin < rect.bottom && floating.bottom + margin > rect.top;
      }));
      setVisible(window.scrollY > 300 && !covered && !analyticsCovered);
      if (covered || analyticsCovered) setOpen(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    document.addEventListener("focusin", onScroll);
    // Consent UI can appear or change height after hydration without a scroll.
    const resizeObserver = new ResizeObserver(onScroll);
    resizeObserver.observe(document.body);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("focusin", onScroll);
      resizeObserver.disconnect();
    };
  }, [pathname, open]);

  useEffect(() => {
    if (!formCovered) return;
    const frame = requestAnimationFrame(() => setOpen(false));
    return () => cancelAnimationFrame(frame);
  }, [formCovered]);

  if (isMapPage || isContactPage) return null;

  const phone = primaryContactLinks(contact).find((item) => item.event === "phone_click");
  const { direct, channels } = socialContactLinks(contact);
  const renderIcons = (items: SocialContactLink[]) => items.map(({ brand, href, label }) =>
    <SocialIconLink key={brand} brand={brand} href={href}
      {...leadAnalyticsProps("messenger_click", { sourceType: "floating_contact", cta: label })}
      onClick={() => trackLeadEvent("messenger_click", { sourceType: "floating_contact", cta: label })} />);

  return (
    <div
      ref={floatingRef}
      inert={!available}
      className={cn(
        floatStyles.container,
        "fixed z-40 flex flex-col items-end gap-2 transition-all duration-300",
        "bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 md:bottom-8 md:left-8",
        available
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0"
      )}
    >
      {open && available && (
        <div className={cn("sh-floating-contact-menu max-h-[70dvh] max-w-[calc(100vw-2rem)] overflow-y-auto flex flex-col gap-1 mb-1 rounded-[var(--sh-radius-panel)] border border-white/70 bg-background/90 p-2 backdrop-blur-xl supports-[backdrop-filter]:bg-background/75", floatStyles.menu)}>
          <div className="flex flex-wrap items-center gap-2">
            {phone && <a href={phone.href} className="inline-flex min-h-12 items-center px-3 text-sm hover:underline"
              {...leadAnalyticsProps("phone_click", { sourceType: "floating_contact", cta: phone.label })}
              onClick={() => trackLeadEvent("phone_click", { sourceType: "floating_contact", cta: phone.label })}
            >{phone.label}</a>}
            {renderIcons(direct)}
          </div>
          {channels.length > 0 && <div className="px-2 py-2">
            <p className="mb-2 text-xs text-muted-foreground">Новости и анонсы проекта</p>
            <div className="flex flex-wrap gap-2">{renderIcons(channels)}</div>
          </div>}
          <Link
            href={pathname === "/business" ? "#business-form" : "/contact#lead-form"}
            {...leadAnalyticsProps("cta_click", {
              sourceType: "floating_contact",
              cta: "form",
            })}
            onClick={() => {
              trackLeadEvent("cta_click", {
                sourceType: "floating_contact",
                cta: "form",
              });
              setOpen(false);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--sh-radius-control-a)] bg-foreground px-3 py-2 text-sm text-primary-foreground hover:bg-foreground/90 transition-colors"
          >
            Форма на сайте
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Закрыть контакты" : label}
        {...leadAnalyticsProps("contact_click", {
          sourceType: "floating_contact",
          cta: label,
        })}
        className={cn("sh-floating-contact-button inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-full border border-white/70 bg-background/80 px-4 text-sm text-foreground backdrop-blur-xl transition-colors hover:bg-background supports-[backdrop-filter]:bg-background/65", floatStyles.control)}
      >
        {open ? <X size={16} aria-hidden /> : <MessageCircle size={16} aria-hidden />}
        <span className="hidden sm:inline">{label}</span>
      </button>
    </div>
  );
}
