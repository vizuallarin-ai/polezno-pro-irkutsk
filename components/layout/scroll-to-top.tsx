"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useActionFormInViewport } from "./use-action-form-viewport";
import floatStyles from "./floating-controls.module.css";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

const SHOW_AFTER_PX = 600;

export function ScrollToTop() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const formCovered = useActionFormInViewport(pathname);
  const available = visible && !formCovered;
  const isMapPage = pathname === "/map" || pathname.startsWith("/map/");

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  if (isMapPage) return null;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Наверх"
      inert={!available}
      className={cn(
        floatStyles.control,
        "sh-scroll-to-top fixed z-40 flex h-12 w-12 items-center justify-center rounded-full border border-white/70 bg-background/80 text-foreground backdrop-blur-xl transition-all duration-300 hover:bg-background supports-[backdrop-filter]:bg-background/65",
        "bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 md:bottom-8 md:right-8",
        available
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0"
      )}
    >
      <ArrowUp size={18} aria-hidden />
    </button>
  );
}
