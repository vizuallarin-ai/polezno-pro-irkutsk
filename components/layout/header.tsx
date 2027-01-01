"use client";

import { useState, useEffect, useRef, useMemo, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, AnimatePresence, type Variants, useReducedMotion } from "framer-motion";
import { Menu, X, ChevronDown, Search, Bookmark } from "lucide-react";
import { cn } from "@/lib/utils";
import { nextHeaderScroll } from "@/lib/header-scroll";
import glass from "./header-glass.module.css";
import mobile from "./mobile-menu.module.css";
import type { NavItem } from "@/types/navigation";
import {
  PRIMARY_NAV_LINKS,
  MORE_NAV_LINKS,
} from "@/lib/navigation-constants";
import { formatRussianText } from "@/lib/typography/russian";
import { ProjectWordmarkText } from "@/components/visual/project-wordmark";
import { buildTopNavigationEntries, isCompactNavLinkActive, MY_IRKUTSK_LINK, type CompactNavigationGroup } from "@/lib/navigation-presentation";

function isExternalHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

const easeInOut: [number, number, number, number] = [0.76, 0, 0.24, 1];

const menuVariants: Variants = {
  closed: { opacity: 0, x: 24 },
  open: { opacity: 1, x: 0, transition: { duration: .24, ease: easeInOut } },
  exit: { opacity: 0, x: 24, transition: { duration: .18, ease: easeInOut } },
};

// Every top-level item, including disclosures, uses this same stagger.
const MOBILE_ENTRY_STAGGER = .038;
const MOBILE_ENTRY_DURATION = .18;
const linkVariants: Variants = {
  closed: { opacity: 0, x: 8 },
  open: (i: number) => ({
    opacity: 1, x: 0,
    transition: { delay: i * MOBILE_ENTRY_STAGGER, duration: MOBILE_ENTRY_DURATION, ease: [0.22, 0.7, 0.2, 1] as [number, number, number, number] },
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

function QueryNavLink(props: NavLinkProps) {
  const params = useSearchParams();
  return <ResolvedNavLink {...props} contactIntent={params.get("intent")} filter={params.get("filter")} />;
}

function NavLink(props: NavLinkProps) {
  if (["/contact", "/map"].includes(props.link.href.split(/[?#]/, 1)[0])) {
    return <Suspense fallback={<ResolvedNavLink {...props} contactIntent={null} filter={null} />}>
      <QueryNavLink {...props} />
    </Suspense>;
  }
  return <ResolvedNavLink {...props} />;
}

function ResolvedNavLink({ link, className, onClick, contactIntent, filter }: NavLinkProps & { contactIntent?: string | null; filter?: string | null }) {
  const pathname = usePathname();
  const active = isCompactNavLinkActive(link, pathname, filter ?? null, contactIntent ?? null);
  const resolvedClassName = cn(className, active && "text-baikal");
  const label = <span data-nav-label>{formatRussianText(link.label)}</span>;

  if (link.href === "/my") {
    // Switching document roots keeps public-page analytics out of the private, device-only list.
    return <a href="/my" className={resolvedClassName} onClick={onClick} aria-current={active ? "page" : undefined}>{label}</a>;
  }
  if (isExternalHref(link.href)) {
    return (
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(resolvedClassName, "gap-2")}
        onClick={onClick}
      >
        {label}<span className="sr-only">, откроется в новой вкладке</span>
      </a>
    );
  }

  return (
    <Link href={link.href} className={resolvedClassName} onClick={onClick} aria-current={active ? "page" : undefined}>
      {label}
    </Link>
  );
}

function NavigationDropdown({ group }: { group: CompactNavigationGroup }) {
  const {id:groupId,label}=group;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();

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
    const handleFocus = (event: FocusEvent) => {
      if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) setOpen(false);
    };
    // A wide dropdown cannot remain open when the compact menu takes over.
    const trigger = triggerRef.current;
    const handleCapacity = () => {
      if (!open || !trigger || trigger.getClientRects().length) return;
      const active = document.activeElement;
      const restoreFocus = active === document.body || Boolean(active && ref.current?.contains(active));
      setOpen(false);
      if (restoreFocus) {
        const header = trigger.closest("header");
        const menu = header?.querySelector<HTMLElement>('[data-header-action="menu"]');
        const search = header?.querySelector<HTMLElement>('a[href="/search"]');
        (menu?.getClientRects().length ? menu : search)?.focus({ preventScroll: true });
      }
    };
    const capacityObserver = open && typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleCapacity) : null;
    if (trigger) capacityObserver?.observe(trigger);
    window.addEventListener("resize", handleCapacity);
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("focusin", handleFocus);
    document.addEventListener("keydown", handleKey);
    return () => {
      capacityObserver?.disconnect();
      window.removeEventListener("resize", handleCapacity);
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("focusin", handleFocus);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={groupId === "irkutsk" ? undefined : "relative"}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn("sh-nav-disclosure font-semibold text-foreground/85", glass.category, glass.disclosure)}
        aria-expanded={open}
        aria-controls={open ? `site-mega-menu-${groupId}` : undefined}
      >
        <span data-nav-label>{label}</span><ChevronDown size={14} aria-hidden="true" className={glass.dropdownChevron} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.2, ease: [0.2, 0.7, 0.2, 1] }}
            id={`site-mega-menu-${groupId}`}
            className={cn("sh-mega-panel absolute left-0 top-full z-50 mt-3", groupId === "irkutsk" ? glass.compactPanel : cn("sh-mega-panel--single", groupId === "keepsakes" && "sh-mega-panel--edge-right"))}
          >
            <nav aria-label={`${label}: разделы ИркПортала`} className={groupId === "irkutsk" ? glass.compactGrid : undefined}>
              {group.sections.map(section => (
                <section key={section.id} className={cn("sh-mega-group", glass.compactSection)} aria-label={section.label ?? label}>
                  {section.label && <h2>{section.label}</h2>}
                  <ul>
                    {section.items.map(link => (
                      <li key={link.id}><NavLink link={link} className="sh-mega-link" onClick={() => setOpen(false)} /></li>
                    ))}
                  </ul>
                </section>
              ))}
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
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();
  const navEntries = useMemo(() => buildTopNavigationEntries(allLinks ?? [...primaryLinks,...moreLinks]), [allLinks, primaryLinks, moreLinks]);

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
        || [...header.querySelectorAll<HTMLElement>('[aria-expanded="true"]')].some(element => element.getClientRects().length > 0);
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
    // Navigation changes close the drawer on the next browser frame; cancel stale callbacks.
    const frame = requestAnimationFrame(() => setIsOpen(false));
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const panel = mobileMenuRef.current;
    if (!panel) return;
    const opener = mobileMenuButtonRef.current;
    const restoreSearch = headerRef.current?.querySelector<HTMLElement>('a[href="/search"]');
    // Keep the native page scrollbar and its layout gutter during drawer use.

    const focusable = () => [...panel.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )].filter((element) => {
      if (!element.getClientRects().length || element.closest("[inert]")) return false;
      const collapsed = element.closest("details:not([open])");
      return !collapsed || Boolean(collapsed.querySelector("summary")?.contains(element));
    });
    const focusFirst = () => focusable()[0]?.focus({ preventScroll: true });
    focusFirst();

    const handleKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = focusable();
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (!panel.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const containFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !panel.contains(event.target)) focusFirst();
    };
    const desktop = window.matchMedia("(min-width: 1280px)");
    // The compact trigger can stay visible on a wide screen with enlarged text.
    const closeOnDesktop = () => { if (opener && !opener.getClientRects().length) setIsOpen(false); };
    const capacityObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(closeOnDesktop);
    if (headerRef.current) capacityObserver?.observe(headerRef.current);
    if (opener) capacityObserver?.observe(opener);
    document.addEventListener("keydown", handleKeys);
    document.addEventListener("focusin", containFocus);
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.removeEventListener("keydown", handleKeys);
      document.removeEventListener("focusin", containFocus);
      desktop.removeEventListener("change", closeOnDesktop);
      capacityObserver?.disconnect();
      if (opener?.getClientRects().length) opener.focus({ preventScroll: true });
      else restoreSearch?.focus({ preventScroll: true });
    };
  }, [isOpen]);
  const navLinkClass = cn("relative font-semibold text-foreground/85", glass.category);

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
                <ProjectWordmarkText projectName={projectName}/><span className="sr-only">, на главную</span>
              </Link>
              <p className="mt-0 text-[11px] md:text-xs text-muted-foreground leading-snug max-w-[19rem] text-pretty">
                {formatRussianText(descriptor)}
              </p>
            </div>

            <nav
              className={cn("hidden min-[1280px]:flex items-center gap-1", glass.compactNavigation)}
              aria-label="Основная навигация"
            >
              {navEntries.map((entry) => entry.kind === "link" ? (
                <NavLink key={entry.link.id} link={entry.link} className={navLinkClass} />
              ) : (
                <NavigationDropdown key={pathname+":"+entry.group.id} group={entry.group} />
              ))}
            </nav>

            <div className={cn("flex items-center gap-1 sm:gap-2 shrink-0", glass.utilities)}>
              {/* Native document navigation preserves the isolated private /my root. */}
              <a href="/my" aria-label="Мой Иркутск" title="Мой Иркутск" data-header-action="my" className={cn(glass.tool,glass.myTool)}><Bookmark size={19} aria-hidden="true" /><span className={glass.myLabel}>Мой Иркутск</span></a>
              <Link href="/search" prefetch={false} aria-label="Поиск по сайту" title="Поиск по сайту" className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted focus-visible:outline-offset-2", glass.tool)}><Search size={20} aria-hidden="true" /></Link>
              <Link className={cn("e5-header-contact", glass.primary, glass.contact)} href="/contact">Связаться с Алёной</Link>
              <button
                ref={mobileMenuButtonRef}
                data-header-action="menu"
                onClick={() => { if (!isOpen) setMobileGroup(null); setIsOpen(!isOpen); }}
                className={cn("min-[1280px]:hidden ml-auto flex items-center justify-center w-11 h-11 rounded-[14px_8px_14px_8px] border border-border bg-background text-foreground hover:bg-muted transition-colors", glass.tool, glass.menuTrigger)}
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
            key="mobile-menu-scrim"
            className={mobile.scrim}
            data-mobile-menu-scrim=""
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : .18 }}
            onClick={() => setIsOpen(false)}
          />
        )}
        {isOpen && (
          <motion.div
            key="mobile-menu"
            id="site-mobile-menu"
            ref={mobileMenuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Навигация по сайту"
            data-lenis-prevent=""
            variants={reducedMotion ? undefined : menuVariants}
            initial={reducedMotion ? false : "closed"}
            animate={reducedMotion ? { opacity: 1, x: 0, transition: { duration: 0 } } : "open"}
            exit={reducedMotion ? { opacity: 0, transition: { duration: 0 } } : "exit"}
            className={cn("sh-mobile-menu", mobile.drawer)}
          >
            <div className={mobile.toolbar}>
              <p className={mobile.title}>Меню</p>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className={cn("flex items-center justify-center border border-border bg-card text-foreground", glass.mobileClose, mobile.close)}
                aria-label="Закрыть меню"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <nav className={mobile.quickActions} aria-label="Быстрый доступ">
              <NavLink link={MY_IRKUTSK_LINK} className={mobile.row} onClick={() => setIsOpen(false)} />
              <Link href="/search" className={mobile.row} onClick={() => setIsOpen(false)}>Поиск</Link>
            </nav>
            <nav className={cn("sh-mobile-navigation", mobile.navigation)} aria-label="Основная навигация">
              {navEntries.map((entry, i) => (
                <motion.div
                  key={entry.kind === "link" ? entry.link.id : entry.group.id}
                  data-mobile-entry={entry.kind === "link" ? entry.link.id : entry.group.id}
                  custom={i}
                  className={mobile.entry}
                  variants={reducedMotion ? undefined : linkVariants}
                  initial={reducedMotion ? false : "closed"}
                  animate={reducedMotion ? { opacity: 1, x: 0, transition: { duration: 0 } } : "open"}
                >
                  {entry.kind === "link" ? (
                    <NavLink
                      link={entry.link}
                      className={mobile.row}
                      onClick={() => setIsOpen(false)}
                    />
                  ) : (
                    <details className={cn("sh-mobile-group", mobile.group)} open={mobileGroup === entry.group.id}>
                      <summary onClick={(event) => {
                        event.preventDefault();
                        setMobileGroup((current) => current === entry.group.id ? null : entry.group.id);
                      }}>
                        <span>{entry.group.label}</span>
                        <ChevronDown size={15} className={mobile.chevron} aria-hidden="true" />
                      </summary>
                      <div className={mobile.sections}>
                        {entry.group.sections.map(section => (
                          <section key={section.id} className={mobile.section} aria-label={section.label ?? entry.group.label}>
                            {section.label && <h3>{section.label}</h3>}
                            <ul>
                              {section.items.map(link => (
                                <li key={link.id}><NavLink link={link} className={cn("sh-mobile-group-link", mobile.child)} onClick={() => setIsOpen(false)} /></li>
                              ))}
                            </ul>
                          </section>
                        ))}
                      </div>
                    </details>
                  )}
                </motion.div>
              ))}
            </nav>
            <div className={mobile.drawerContact}><Link href="/contact" className={mobile.row} onClick={() => setIsOpen(false)}>Связаться с Алёной</Link></div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
