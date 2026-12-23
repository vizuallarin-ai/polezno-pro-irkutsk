"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useActionFormInViewport } from "@/components/layout/use-action-form-viewport";
import Link from "next/link";
import { MessageCircle, X, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { primaryContactLinks } from "@/lib/contact-display";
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
      setVisible(window.scrollY > 300 && !covered);
      if (covered) setOpen(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    if (!formCovered) return;
    const frame = requestAnimationFrame(() => setOpen(false));
    return () => cancelAnimationFrame(frame);
  }, [formCovered]);

  if (isMapPage || isContactPage) return null;

  const items = primaryContactLinks(contact);

  return (
    <div
      inert={!available}
      className={cn(
        "fixed z-40 flex flex-col items-end gap-2 transition-all duration-300",
        "bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 md:bottom-8 md:left-8",
        available
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0"
      )}
    >
      {open && available && (
        <div className="sh-floating-contact-menu max-h-[70dvh] overflow-y-auto flex flex-col gap-1 mb-1 rounded-[var(--sh-radius-panel)] border border-white/70 bg-background/90 p-2 backdrop-blur-xl supports-[backdrop-filter]:bg-background/75">
          {items.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
              {...leadAnalyticsProps(
                item.event,
                { sourceType: "floating_contact", cta: item.label }
              )}
              onClick={() =>
                trackLeadEvent(
                  item.event,
                  { sourceType: "floating_contact", cta: item.label }
                )
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--sh-radius-control-a)] px-3 py-2 text-sm hover:bg-muted transition-colors whitespace-nowrap"
            >
              {item.event === "phone_click" ? (
                <Phone size={14} aria-hidden />
              ) : (
                <MessageCircle size={14} aria-hidden />
              )}
              {item.label}
            </a>
          ))}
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
        className="sh-floating-contact-button inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-full border border-white/70 bg-background/80 px-4 text-sm text-foreground backdrop-blur-xl transition-colors hover:bg-background supports-[backdrop-filter]:bg-background/65"
      >
        {open ? <X size={16} aria-hidden /> : <MessageCircle size={16} aria-hidden />}
        <span className="hidden sm:inline">{label}</span>
      </button>
    </div>
  );
}
