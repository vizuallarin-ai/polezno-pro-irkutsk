"use client";

import { useRef } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight } from "lucide-react";
import { getHomeCtas, type HomeCtaOverrides } from "@/lib/home-ctas";
import { trackAnalyticsEvent } from "@/lib/analytics-events";
import { HOME_COPY_DEFAULTS } from "@/lib/home-content";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function FinalCta({
  supportText = HOME_COPY_DEFAULTS.finalCatalogEmptyDescription,
  eyebrow = HOME_COPY_DEFAULTS.finalEyebrow,
  title = HOME_COPY_DEFAULTS.finalTitle,
  ctaOverrides,
}: {
  supportText?: string;
  eyebrow?: string;
  title?: string;
  ctaOverrides?: HomeCtaOverrides;
} = {}) {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (prefersReduced) return;

      gsap.from(".cta-content > *", {
        opacity: 0,
        y: 50,
        duration: 0.9,
        stagger: 0.15,
        ease: "power3.out",
        immediateRender: false,
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 75%",
        },
      });
    },
    { scope: sectionRef }
  );

  return (
    <section
      ref={sectionRef}
      className="relative py-32 lg:py-48 bg-baikal overflow-hidden"
      aria-labelledby="cta-heading"
    >
      <div className="absolute inset-0 opacity-5">
        <svg
          className="h-full w-full"
          viewBox="0 0 800 600"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <filter id="cta-grain">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.65"
                numOctaves="3"
                stitchTiles="stitch"
              />
            </filter>
          </defs>
          <rect width="100%" height="100%" filter="url(#cta-grain)" />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-8">
        <div className="cta-content max-w-3xl">
          <p className="type-eyebrow text-white/45 mb-6">{eyebrow}</p>
          <h2
            id="cta-heading"
            className="type-display-l text-white mb-8 max-w-[14ch]"
          >
            {title}
          </h2>
          <p className="type-lead text-white/60 mb-12 max-w-md">{supportText}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {getHomeCtas("home-final", ctaOverrides).map((cta, index) => (
              <Link
                key={cta.key}
                href={cta.href}
                onClick={() => {
                  trackAnalyticsEvent(
                    cta.key === "training" ? "business_cta_click" : "hero_cta_click",
                    { sourceBlock: cta.sourceBlock, cta: cta.label, path: cta.href },
                  );
                }}
                className={`cta-label cta-label-wrap-sm type-button ${index === 0 ? "cta-on-dark-primary" : "cta-on-dark-secondary"}`}
              >
                {cta.label}<ArrowRight size={14} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
