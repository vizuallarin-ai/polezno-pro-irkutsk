"use client";

import { useState, useEffect, useRef, useMemo, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, AnimatePresence, type Variants, useReducedMotion } from "framer-motion";
import { Menu, X, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { nextHeaderScroll } from "@/lib/header-scroll";
import glass from "./header-glass.module.css";
import type { NavItem } from "@/types/navigation";
import {
  PRIMARY_NAV_LINKS,
  MORE_NAV_LINKS,
} from "@/lib/navigation-constants";
import { formatRussianText } from "@/lib/typography/russian";
import { buildTopNavigationEntries, groupMoreNavigationItems, uniqueNavigationLinks, type NavigationGroupId } from "@/lib/navigation-presentation";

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
  allLinks?: NavItem[];
  projectName?: string;
  projectDescriptor?: string;
}

type NavLinkProps = { link: NavItem; className: string; onClick?: () => void };

function ContactIntentNavLink(props: NavLinkProps) {
  const params = useSearchParams();
  return <ResolvedNavLink {...props} contactIntent={params.get("intent")} />;
}

function NavLink(props: NavLinkProps) {
  if (props.link.href.split(/[?#]/, 1)[0] === "/contact") {
    return <Suspense fallback={<ResolvedNavLink {...props} contactIntent={null} />}>
      <ContactIntentNavLink {...props} />
    </Suspense>;
  }
  return <ResolvedNavLink {...props} />;
}

function ResolvedNavLink({ link, className, onClick, contactIntent }: NavLinkProps & { contactIntent?: string | null }) {
  const pathname = usePathname();
  const route = link.href.split(/[?#]/, 1)[0];
  const active = Boolean(route && route !== "/" && (pathname === route || pathname.startsWith(`${route}/`)) &&
    (route !== "/contact" || (link.id === "baikal" ? contactIntent === "baikal" : contactIntent !== "baikal")));
  const resolvedClassName = cn(className, active && "text-baikal");
  const label = (
    <>
      {formatRussianText(link.label)}
      <span className={cn("absolute -bottom-0.5 left-0 h-px w-0 bg-foreground transition-all duration-300 group-hover:w-full", active && "w-full")} />
    </>
  );

  if (link.href === "/my") {
    // Switching document roots keeps public-page analytics out of the private, device-only list.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    return <a href="/my" className={resolvedClassName} onClick={onClick}>{label}</a>;
  }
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

function NavigationDropdown({ groupId, label, links }: { groupId: NavigationGroupId; label: string; links: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();
  const group = groupMoreNavigationItems(links).groups.find((item) => item.id === groupId);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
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
        onClick={() => setOpen((value) => !value)}
        className={cn("sh-nav-disclosure inline-flex min-h-12 items-center gap-2 px-3 font-semibold text-foreground/85 transition-colors hover:text-foreground", glass.disclosure)}
        aria-expanded={open}
        aria-controls={open ? `site-mega-menu-${groupId}` : undefined}
      >
        {label}
        <ChevronDown size={15} aria-hidden="true" className={cn("transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.2, ease: [0.2, 0.7, 0.2, 1] }}
            id={`site-mega-menu-${groupId}`}
            className={cn("sh-mega-panel sh-mega-panel--single absolute left-0 top-full z-50 mt-3 overflow-hidden", groupId === "keepsakes" && "sh-mega-panel--edge-right")}
          >
            <nav aria-label={`${label}: разделы ИркПортала`}>
              {group ? (
                <section className={`sh-mega-group sh-mega-group--${group.id}`} aria-label={group.label}>
                  <ul>
                    {group.items.map((link) => (
                      <li key={link.id}>
                        <NavLink link={link} className="sh-mega-link" onClick={() => setOpen(false)} />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
export function Header({
  primaryLinks = PRIMARY_NAV_LINKS,
  moreLinks = MORE_NAV_LINKS,
  allLinks,
  projectName = "Полезно про Иркутск",
  projectDescriptor = "Авторский навигатор по городу от Алёны Ямщиковой",
}: HeaderProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [mobileGroup, setMobileGroup] = useState<string | null>("explore");
  const [isScrolled, setIsScrolled] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const reducedMotion = useReducedMotion();
  const visibleLinks = useMemo(() => {
    return uniqueNavigationLinks([
      ...(allLinks ?? [...primaryLinks, ...moreLinks]),
      { id: "guest-saved", href: "/my", label: "Мой Иркутск", placement: "opportunities" },
    ]);
  }, [allLinks, primaryLinks, moreLinks]);
  const menuLinks = visibleLinks.filter((link) => link.placement !== "main");
  const navEntries = buildTopNavigationEntries(visibleLinks);

  const descriptor =
    projectDescriptor?.trim() ||
    "Авторский навигатор по городу от Алёны Ямщиковой";

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let frame = 0;
    let state = { anchor: Math.max(0, window.scrollY), hidden: false };
    const sync = () => {
      frame = 0;
      // Clamp rubber-band overscroll at either edge on touch browsers.
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.min(window.scrollY, max));
      const pinned = isOpen || header.contains(document.activeElement)
        || Boolean(header.querySelector('[aria-expanded="true"]'));
      state = nextHeaderScroll(state, y, header.offsetHeight, pinned);
      setIsScrolled(y > 24);
      setIsHidden(state.hidden);
    };
    const update = () => { if (!frame) frame = requestAnimationFrame(sync); };
    update();
    window.addEventListener("scroll", update, { passive: true });
    header.addEventListener("focusin", update);
    return () => {
      window.removeEventListener("scroll", update);
      header.removeEventListener("focusin", update);
      cancelAnimationFrame(frame);
    };
  }, [isOpen, pathname]);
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
      <header ref={headerRef} className={cn("sh-site-header fixed inset-x-0 top-0 z-40", glass.glass)} data-scrolled={isScrolled} data-hidden={isHidden && !isOpen}>
        <div className="sh-header-shell mx-auto max-w-[92rem] px-3 sm:px-5 lg:px-8">
          <div className="sh-header-panel flex items-center justify-between gap-4 lg:gap-8 px-4 sm:px-6">
            <div className="sh-header-brand flex min-w-0 flex-col justify-center gap-1">
              <Link
                href="/"
                className="sh-wordmark shrink-0 text-foreground hover:text-baikal transition-colors duration-200 whitespace-nowrap"
              >
                {projectName.toLowerCase().trim() === "полезно про иркутск" ? <><span className="e5-brand-eyebrow">Полезно про</span>{" "}<span>Иркутск</span></> : formatRussianText(projectName)}<span className="sr-only">, на главную</span>
              </Link>
              <p className="mt-0 text-[11px] md:text-xs text-muted-foreground leading-snug max-w-[19rem] text-pretty">
                {formatRussianText(descriptor)}
              </p>
            </div>

            <nav
              className="hidden min-[1366px]:flex items-center gap-1"
              aria-label="Основная навигация"
            >
              {navEntries.map((entry) => entry.kind === "link" ? (
                <NavLink key={entry.link.id} link={entry.link} className={navLinkClass} />
              ) : (
                <NavigationDropdown key={entry.group.id} groupId={entry.group.id} label={entry.group.label} links={menuLinks} />
              ))}
            </nav>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <Link href="/search" prefetch={false} aria-label="Поиск по сайту" title="Поиск по сайту" className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted focus-visible:outline-offset-2", glass.tool)}><Search size={20} aria-hidden="true" /></Link>
              <Link className={cn("e5-header-contact", glass.primary)} href="/contact">Связаться с Алёной</Link>
              <button
                ref={mobileMenuButtonRef}
                onClick={() => setIsOpen(!isOpen)}
                className={cn("min-[1366px]:hidden ml-auto flex items-center justify-center w-12 h-12 rounded-[14px_8px_14px_8px] border border-border bg-background text-foreground hover:bg-muted transition-colors", glass.tool)}
                aria-label={isOpen ? "Закрыть меню" : "Открыть меню"}
                aria-expanded={isOpen}
                aria-controls={isOpen ? "site-mobile-menu" : undefined}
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
            className="sh-mobile-menu fixed inset-0 z-50 flex flex-col overflow-y-auto px-6 pb-10"
          >
            <div className={cn("sh-mobile-menu-toolbar sticky top-0 z-20 -mx-6 mb-3 flex shrink-0 justify-end px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2", glass.mobileToolbar)}>
              <button
                onClick={() => setIsOpen(false)}
                className={cn("flex h-12 w-12 items-center justify-center rounded-[14px_8px_14px_8px] border border-border bg-card text-foreground shadow-sm", glass.mobileClose)}
                aria-label="Закрыть меню"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="sh-mobile-navigation" aria-label="Основная навигация">
              {navEntries.map((entry, i) => entry.kind === "link" ? (
                <motion.div
                  key={entry.link.id}
                  custom={i}
                  variants={linkVariants}
                  initial="closed"
                  animate="open"
                >
                  <NavLink
                    link={entry.link}
                    className="rounded-[14px_6px_14px_6px] border-b border-border/60 px-4 py-3 text-xl sm:text-2xl font-medium tracking-tight text-foreground hover:bg-muted/70 hover:text-baikal transition-colors duration-200 block"
                    onClick={() => setIsOpen(false)}
                  />
                </motion.div>
              ) : (
                <details key={entry.group.id} className="sh-mobile-group" open={mobileGroup === entry.group.id}>
                  <summary onClick={(event) => { event.preventDefault(); setMobileGroup((current) => current === entry.group.id ? null : entry.group.id); }}>{entry.group.label}<ChevronDown size={18} aria-hidden="true" /></summary>
                  <ul>
                    {entry.group.items.map((link) => (
                      <li key={link.id}>
                        <NavLink link={link} className="sh-mobile-group-link" onClick={() => setIsOpen(false)} />
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
