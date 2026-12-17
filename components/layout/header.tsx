"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, type Variants, useReducedMotion } from "framer-motion";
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
import { groupMoreNavigationItems } from "@/lib/navigation-presentation";

function isExternalHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function navigationDestinationKey(href: string): string {
  try {
    const url = new URL(href, "https://irkportal.invalid");
    url.searchParams.sort();
    const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/u, "") : "/";
    return `${url.origin}${pathname}?${url.searchParams.toString()}${url.hash}`;
  } catch {
    return href.trim();
  }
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
  const resolvedClassName = cn(className, active && "text-baikal");
  const label = (
    <>
      {formatRussianText(link.label)}
      <span className={cn("absolute -bottom-0.5 left-0 h-px w-0 bg-foreground transition-all duration-300 group-hover:w-full", active && "w-full")} />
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
  const availableItems = items.length > 0
    ? items
    : [{ href: "/contact#lead-form", label: "Форма на сайте", external: false }];

  if (variant === "list") {
    return (
      <div className="flex flex-col gap-3">
        <p className="type-caption uppercase tracking-widest text-muted-foreground">
          {formatRussianText(label)}
        </p>
        {availableItems.map((item) =>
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
        className="hidden md:inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-foreground/80 hover:text-foreground transition-colors duration-200"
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
            {availableItems.map((item) =>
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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();
  const { groups, baikal } = groupMoreNavigationItems(links);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="sh-nav-disclosure relative inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-foreground/80 hover:text-foreground transition-colors group"
        aria-expanded={open}
        aria-controls="site-mega-menu"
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
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            id="site-mega-menu"
            className="sh-mega-panel absolute right-0 top-full z-50 mt-4 overflow-hidden"
          >
            <nav aria-label="Дополнительные разделы ИркПортала" className="sh-mega-grid">
              {groups.map((group) => (
                <section key={group.id} className={`sh-mega-group sh-mega-group--${group.id}`} aria-labelledby={`site-mega-${group.id}`}>
                  <h2 id={`site-mega-${group.id}`}>{group.label}</h2>
                  <ul>
                    {group.items.map((link) => (
                      <li key={link.id}>
                        <NavLink link={link} className="sh-mega-link" onClick={() => setOpen(false)} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {baikal ? (
                <NavLink link={baikal} className="sh-mega-baikal" onClick={() => setOpen(false)} />
              ) : null}
            </nav>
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
  const [isScrolled, setIsScrolled] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const reducedMotion = useReducedMotion();
  const headerCta = useMemo(
    () => resolveContextualCta(pathname, ctaLabel, ctaHref),
    [pathname, ctaLabel, ctaHref]
  );

  const { visiblePrimaryLinks, visibleMoreLinks } = useMemo(() => {
    const ctaKey = navigationDestinationKey(headerCta.href);
    const seen = new Set([ctaKey]);
    const visiblePrimaryLinks = primaryLinks.filter((link) => {
      const key = navigationDestinationKey(link.href);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const visibleMoreLinks = moreLinks.filter((link) => {
      const key = navigationDestinationKey(link.href);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { visiblePrimaryLinks, visibleMoreLinks };
  }, [primaryLinks, moreLinks, headerCta.href]);
  const menuPresentation = groupMoreNavigationItems(visibleMoreLinks);

  const descriptor =
    projectDescriptor?.trim() ||
    "Авторский навигатор по городу от Алёны Ямщиковой";

  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > 24);
        frame = 0;
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      wasOpen.current = true;
      mobileMenuRef.current?.querySelector<HTMLElement>("button, a")?.focus();
      const handleKeys = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          setIsOpen(false);
          return;
        }
        if (event.key !== "Tab" || !mobileMenuRef.current) return;
        const focusable = [...mobileMenuRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )].filter((element) => element.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      };
      document.addEventListener("keydown", handleKeys);
      return () => {
        document.removeEventListener("keydown", handleKeys);
        document.body.style.overflow = "";
        if (wasOpen.current) {
          wasOpen.current = false;
          mobileMenuButtonRef.current?.focus();
        }
      };
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const navLinkClass =
    "relative group inline-flex min-h-12 items-center px-3 text-[length:var(--sh-nav-size)] font-semibold text-foreground/85 hover:text-foreground transition-colors duration-200 focus-visible:outline-offset-2";

  return (
    <>
      <header className="sh-site-header fixed inset-x-0 top-0 z-40" data-scrolled={isScrolled ? "true" : "false"}>
        <div className="sh-header-shell mx-auto max-w-[92rem] px-3 sm:px-5 lg:px-8">
          <div className="sh-header-panel flex items-center justify-between gap-4 lg:gap-8 px-4 sm:px-6">
            <div className="flex min-w-0 flex-col justify-center gap-1">
              <Link
                href="/"
                className="sh-wordmark shrink-0 text-foreground hover:text-baikal transition-colors duration-200 whitespace-nowrap"
                aria-label={`${formatRussianText(projectName)} - на главную`}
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
              {visiblePrimaryLinks.map((link) => (
                <span key={link.id} className="contents">
                  <NavLink link={link} className={navLinkClass} />
                  {link.id === "about" && (
                    <ContactDropdown contact={contact} label={contactCtaLabel} />
                  )}
                </span>
              ))}
              <MoreDropdown links={visibleMoreLinks} />
            </nav>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <Link
                href={headerCta.href}
                className="sh-button sh-button--primary hidden xl:inline-flex whitespace-nowrap px-5 xl:px-6"
              >
                {formatRussianText(headerCta.label)}
              </Link>

              <button
                ref={mobileMenuButtonRef}
                onClick={() => setIsOpen(!isOpen)}
                className="xl:hidden flex items-center justify-center w-12 h-12 rounded-[14px_8px_14px_8px] border border-border bg-background text-foreground hover:bg-muted transition-colors"
                aria-label={isOpen ? "Закрыть меню" : "Открыть меню"}
                aria-expanded={isOpen}
                aria-controls="site-mobile-menu"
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
            id="site-mobile-menu"
            ref={mobileMenuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Навигация по сайту"
            variants={reducedMotion ? undefined : menuVariants}
            initial={reducedMotion ? { opacity: 0 } : "closed"}
            animate={reducedMotion ? { opacity: 1, transition: { duration: 0.01 } } : "open"}
            exit={reducedMotion ? { opacity: 0, transition: { duration: 0.01 } } : "exit"}
            className="sh-mobile-menu fixed inset-0 z-50 flex flex-col overflow-y-auto px-6 pt-24 pb-10"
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
              {visiblePrimaryLinks.map((link, i) => (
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

            <nav className="sh-mobile-groups mt-8" aria-label="Дополнительные разделы">
              {menuPresentation.groups.map((group) => (
                <details key={group.id} className="sh-mobile-group" open={group.id === "explore"}>
                  <summary>{group.label}<ChevronDown size={18} aria-hidden="true" /></summary>
                  <ul>
                    {group.items.map((link) => (
                      <li key={link.id}>
                        <NavLink link={link} className="sh-mobile-group-link" onClick={() => setIsOpen(false)} />
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
              {menuPresentation.baikal ? (
                <NavLink link={menuPresentation.baikal} className="sh-mobile-baikal" onClick={() => setIsOpen(false)} />
              ) : null}
            </nav>

            <motion.div
              custom={visiblePrimaryLinks.length + visibleMoreLinks.length}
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
