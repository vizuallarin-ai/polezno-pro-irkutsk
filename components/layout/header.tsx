"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import { Menu, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/types/navigation";
import {
  PRIMARY_NAV_LINKS,
  MORE_NAV_LINKS,
  DEFAULT_CTA,
} from "@/lib/navigation-constants";
import {
  CTA,
  assistWalkHref,
  buildContactHref,
} from "@/lib/cta-constants";
import type { SiteContacts } from "@/lib/site-settings";
import { leadAnalyticsProps, trackLeadEvent } from "@/lib/analytics-events";
import { formatRussianText } from "@/lib/typography/russian";

function isExternalHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

const easeInOut: [number, number, number, number] = [0.76, 0, 0.24, 1];

const menuVariants: Variants = {
  closed: { opacity: 0, x: "100%" },
  open: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.4, ease: easeInOut },
  },
  exit: {
    opacity: 0,
    x: "100%",
    transition: { duration: 0.3, ease: easeInOut },
  },
};

const linkVariants: Variants = {
  closed: { opacity: 0, y: 20 },
  open: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.1 + i * 0.07,
      duration: 0.4,
      ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number],
    },
  }),
};

interface HeaderProps {
  primaryLinks?: NavItem[];
  moreLinks?: NavItem[];
  ctaLabel?: string;
  ctaHref?: string;
  contactCtaLabel?: string;
  projectName?: string;
  projectDescriptor?: string;
  contact?: SiteContacts;
}

function NavLink({
  link,
  className,
  onClick,
}: {
  link: NavItem;
  className: string;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const route = link.href.split(/[?#]/, 1)[0];
  const active = Boolean(route && route !== "/" && (pathname === route || pathname.startsWith(`${route}/`)));
  const resolvedClassName = cn(className, active && "text-baikal bg-baikal/5");
  const label = (
    <>
      {formatRussianText(link.label)}
      <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-foreground transition-all duration-300 group-hover:w-full" />
    </>
  );

  if (isExternalHref(link.href)) {
    return (
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className={resolvedClassName}
        onClick={onClick}
      >
        {label}
      </a>
    );
  }

  return (
    <Link href={link.href} className={resolvedClassName} onClick={onClick} aria-current={active ? "page" : undefined}>
      {label}
    </Link>
  );
}

function ContactDropdown({
  contact,
  label = "Связаться",
  onNavigate,
  variant = "dropdown",
}: {
  contact?: SiteContacts;
  label?: string;
  onNavigate?: () => void;
  variant?: "dropdown" | "list";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (variant !== "dropdown") return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [variant]);

  const items = [
    contact?.phone ? { href: `tel:${contact.phone.replace(/[^+\d]/g, "")}`, label: contact.phone, external: false } : null,
    contact?.telegram
      ? { href: contact.telegram, label: "Telegram", external: true }
      : null,
    contact?.max ? { href: contact.max, label: "MAX", external: true } : null,
    contact?.whatsapp ? { href: contact.whatsapp, label: "WhatsApp", external: true } : null,
    { href: "/contact#lead-form", label: "Форма на сайте", external: false },
    contact?.email
      ? { href: `mailto:${contact.email}`, label: "Email", external: false }
      : null,
  ].filter(Boolean) as { href: string; label: string; external: boolean }[];

  if (items.length === 0) return null;

  if (variant === "list") {
    return (
      <div className="flex flex-col gap-3">
        <p className="type-caption uppercase tracking-widest text-muted-foreground">
          {formatRussianText(label)}
        </p>
        {items.map((item) =>
          item.external ? (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="type-body text-foreground hover:text-baikal transition-colors"
              onClick={() => {
                trackLeadEvent("messenger_click", {
                  sourceType: "header",
                  cta: item.label,
                });
                onNavigate?.();
              }}
            >
              {formatRussianText(item.label)}
            </a>
          ) : (
            <Link
              key={item.label}
              href={item.href}
              className="type-body text-foreground hover:text-baikal transition-colors"
              onClick={() => {
                trackLeadEvent("cta_click", {
                  sourceType: "header",
                  cta: item.label,
                });
                onNavigate?.();
              }}
            >
              {formatRussianText(item.label)}
            </Link>
          )
        )}
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="hidden md:inline-flex min-h-11 items-center gap-2 rounded-[12px] px-3 text-sm font-medium text-foreground/80 hover:bg-muted/70 hover:text-foreground transition-colors duration-200"
        aria-expanded={open}
        aria-haspopup="menu"
        {...leadAnalyticsProps("contact_click", {
          sourceType: "header",
          cta: label,
        })}
      >
        {formatRussianText(label)}
        <ChevronDown
          size={14}
          className={cn("transition-transform", open && "rotate-180")}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="sh-menu-panel absolute right-0 top-full z-50 mt-2 min-w-[14rem] overflow-hidden p-2"
          >
            {items.map((item) =>
              item.external ? (
                <a
                  key={item.label}
                  role="menuitem"
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-[10px_5px_10px_5px] px-4 py-3 text-sm text-foreground/80 hover:bg-muted hover:text-foreground transition-colors"
                  onClick={() => {
                    trackLeadEvent("messenger_click", {
                      sourceType: "header",
                      cta: item.label,
                    });
                    setOpen(false);
                    onNavigate?.();
                  }}
                >
                  {formatRussianText(item.label)}
                </a>
              ) : (
                <Link
                  key={item.label}
                  role="menuitem"
                  href={item.href}
                  className="block rounded-[10px_5px_10px_5px] px-4 py-3 text-sm text-foreground/80 hover:bg-muted hover:text-foreground transition-colors"
                  onClick={() => {
                    trackLeadEvent(
                      item.label === "Email" ? "email_click" : "cta_click",
                      { sourceType: "header", cta: item.label }
                    );
                    setOpen(false);
                    onNavigate?.();
                  }}
                >
                  {formatRussianText(item.label)}
                </Link>
              )
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MoreDropdown({ links }: { links: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex min-h-11 items-center gap-2 rounded-[12px] px-3 text-sm font-medium text-foreground/80 hover:bg-muted/70 hover:text-foreground transition-colors group"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        Ещё
        <ChevronDown
          size={14}
          className={cn("transition-transform", open && "rotate-180")}
        />
        <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-foreground transition-all duration-300 group-hover:w-full" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="sh-menu-panel absolute right-0 top-full z-50 mt-3 min-w-[15rem] overflow-hidden p-2"
          >
            {links.map((link) => (
              <div key={`${link.href}-${link.label}`}>
                {isExternalHref(link.href) ? (
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    className="block rounded-[10px_5px_10px_5px] px-4 py-3 text-sm text-foreground/80 hover:bg-muted hover:text-foreground transition-colors"
                    onClick={() => setOpen(false)}
                  >
                    {formatRussianText(link.label)}
                  </a>
                ) : (
                  <Link
                    href={link.href}
                    role="menuitem"
                    className="block rounded-[10px_5px_10px_5px] px-4 py-3 text-sm text-foreground/80 hover:bg-muted hover:text-foreground transition-colors"
                    onClick={() => setOpen(false)}
                  >
                    {formatRussianText(link.label)}
                  </Link>
                )}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function resolveContextualCta(
  pathname: string | null,
  fallbackLabel: string,
  fallbackHref: string
): { label: string; href: string } {
  if (pathname?.startsWith("/business")) {
    return { label: CTA.b2bPrimary.label, href: CTA.b2bPrimary.href };
  }
  if (pathname?.match(/^\/map\/[^/]+/) || pathname?.match(/^\/excursions\//)) {
    const slug =
      pathname?.split("/")[2] ??
      pathname?.replace(/^\/(map|excursions)\//, "") ??
      "";
    const isExcursion = pathname?.startsWith("/excursions/");
    return {
      label: CTA.guided.label,
      href: buildContactHref({
        intent: isExcursion ? "excursion" : "route",
        productType: isExcursion ? "excursion" : "route",
        slug,
        sourceBlock: "header-contextual",
      }),
    };
  }
  return { label: fallbackLabel, href: fallbackHref };
}

export function Header({
  primaryLinks = PRIMARY_NAV_LINKS,
  moreLinks = MORE_NAV_LINKS,
  ctaLabel = DEFAULT_CTA.label,
  ctaHref = DEFAULT_CTA.href,
  contactCtaLabel = "Связаться",
  projectName = "Полезно про Иркутск",
  projectDescriptor = "Авторский навигатор по городу от Алёны Ямщиковой",
  contact,
}: HeaderProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const headerCta = useMemo(
    () => resolveContextualCta(pathname, ctaLabel, ctaHref),
    [pathname, ctaLabel, ctaHref]
  );

  const descriptor =
    projectDescriptor?.trim() ||
    "Авторский навигатор по городу от Алёны Ямщиковой";

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const navLinkClass =
    "relative group inline-flex min-h-11 items-center rounded-[12px] px-3 text-[length:var(--sh-nav-size)] font-medium text-foreground/80 hover:bg-muted/70 hover:text-foreground transition-colors duration-200 focus-visible:outline-offset-2";

  return (
    <>
      <header
        className="sh-site-header fixed top-0 left-0 right-0 z-40 transition-all duration-300"
      >
        <div className="mx-auto max-w-[92rem] px-3 sm:px-5 lg:px-8">
          <div className="flex h-[5rem] lg:h-[5.5rem] items-center justify-between gap-4 lg:gap-8 rounded-b-[22px] border-x border-b border-border/65 bg-background/95 px-4 sm:px-6 shadow-soft backdrop-blur-md">
            <div className="flex min-w-0 flex-col justify-center gap-1">
              <Link
                href="/about"
                className="sh-wordmark shrink-0 text-foreground hover:text-baikal transition-colors duration-200 whitespace-nowrap"
                aria-label={`${formatRussianText(projectName)} - о проекте`}
              >
                {formatRussianText(projectName)}
              </Link>
              <p className="mt-1 text-[11px] md:text-xs text-muted-foreground leading-snug max-w-[19rem] text-pretty">
                {formatRussianText(descriptor)}
              </p>
            </div>

            <nav
              className="hidden xl:flex items-center gap-1 2xl:gap-2"
              aria-label="Основная навигация"
            >
              {primaryLinks.map((link) => (
                <span key={link.id} className="contents">
                  <NavLink link={link} className={link.id === "excursions" || link.id === "events" ? cn(navLinkClass, "border border-baikal/25 text-baikal hover:border-baikal hover:bg-baikal hover:text-white") : navLinkClass} />
                  {link.id === "about" && (
                    <ContactDropdown contact={contact} label={contactCtaLabel} />
                  )}
                </span>
              ))}
              <MoreDropdown links={moreLinks} />
            </nav>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <Link
                href={headerCta.href}
                className="sh-button sh-button--primary hidden xl:inline-flex whitespace-nowrap px-5 xl:px-6"
              >
                {formatRussianText(headerCta.label)}
              </Link>

              <button
                onClick={() => setIsOpen(!isOpen)}
                className="xl:hidden flex items-center justify-center w-12 h-12 rounded-[14px_8px_14px_8px] border border-border bg-background text-foreground hover:bg-muted transition-colors"
                aria-label={isOpen ? "Закрыть меню" : "Открыть меню"}
                aria-expanded={isOpen}
              >
                {isOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="mobile-menu"
            variants={menuVariants}
            initial="closed"
            animate="open"
            exit="exit"
            className="sh-mobile-menu fixed inset-0 z-50 bg-background flex flex-col px-6 pt-24 pb-10 overflow-y-auto"
          >
            <button
              onClick={() => setIsOpen(false)}
                className="absolute top-5 right-6 flex items-center justify-center w-12 h-12 rounded-[14px_8px_14px_8px] border border-border bg-card text-foreground"
              aria-label="Закрыть меню"
            >
              <X size={20} />
            </button>

            <nav
                className="flex flex-col gap-2 mt-2"
              aria-label="Основные разделы"
            >
              <p className="type-caption uppercase tracking-widest text-muted-foreground">
                Главное
              </p>
              {primaryLinks.map((link, i) => (
                <motion.div
                  key={link.id}
                  custom={i}
                  variants={linkVariants}
                  initial="closed"
                  animate="open"
                >
                  <NavLink
                    link={link}
                    className="rounded-[14px_6px_14px_6px] border-b border-border/60 px-4 py-3 text-xl sm:text-2xl font-medium tracking-tight text-foreground hover:bg-muted/70 hover:text-baikal transition-colors duration-200 block"
                    onClick={() => setIsOpen(false)}
                  />
                  {link.id === "about" && <ContactDropdown contact={contact} label={contactCtaLabel} variant="list" onNavigate={() => setIsOpen(false)} />}
                </motion.div>
              ))}
            </nav>

            <nav
              className="flex flex-col gap-4 mt-10"
              aria-label="Ещё разделы"
            >
              <p className="type-caption uppercase tracking-widest text-muted-foreground">
                Ещё
              </p>
              {moreLinks.map((link, i) => (
                <motion.div
                  key={link.id}
                  custom={primaryLinks.length + i}
                  variants={linkVariants}
                  initial="closed"
                  animate="open"
                >
                  <NavLink
                    link={link}
                    className="text-lg font-normal text-foreground/85 hover:text-baikal transition-colors duration-200 block"
                    onClick={() => setIsOpen(false)}
                  />
                </motion.div>
              ))}
            </nav>

            <motion.div
              custom={primaryLinks.length + moreLinks.length}
              variants={linkVariants}
              initial="closed"
              animate="open"
                className="mt-10 flex flex-col gap-5 border-t border-border pt-8"
            >
              <Link
                href={headerCta.href}
                onClick={() => setIsOpen(false)}
                className="sh-button sh-button--primary w-full sm:w-fit"
              >
                {formatRussianText(headerCta.label)}
              </Link>

              <Link
                href={assistWalkHref("mobile-menu")}
                onClick={() => setIsOpen(false)}
                className="type-body-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {CTA.assist.label}
              </Link>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
