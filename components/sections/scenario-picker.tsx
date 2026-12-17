"use client";

import { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { HOME_COPY_DEFAULTS, HOME_SCENARIO_DEFAULTS, type HomeScenario } from "@/lib/home-content";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function ScenarioPicker({
  scenarios = [...HOME_SCENARIO_DEFAULTS],
  eyebrow = HOME_COPY_DEFAULTS.scenariosEyebrow,
  title = HOME_COPY_DEFAULTS.scenariosTitle,
}: {
  scenarios?: HomeScenario[];
  eyebrow?: string;
  title?: string;
}) {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (prefersReduced) return;

      gsap.from(".scenario-header", {
        opacity: 0,
        y: 40,
        duration: 0.8,
        ease: "power3.out",
        immediateRender: false,
        scrollTrigger: {
          trigger: ".scenario-header",
          start: "top 85%",
        },
      });

      gsap.from(".scenario-card", {
        opacity: 0,
        y: 36,
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
        immediateRender: false,
        scrollTrigger: {
          trigger: ".scenario-grid",
          start: "top 82%",
        },
      });
    },
    { scope: sectionRef }
  );

  return (
    <section
      ref={sectionRef}
      className="section-pad surface-recessed"
      aria-labelledby="scenario-heading"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="scenario-header sh-collection-heading mx-auto mb-14 max-w-3xl text-center lg:mb-16">
          <p className="type-eyebrow text-muted-foreground mb-4">
            {eyebrow}
          </p>
          <h2
            id="scenario-heading"
            className="type-section-title text-foreground max-w-xl"
          >
            {title}
          </h2>
        </div>

        <div className="scenario-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {scenarios.map((scenario) => {
            const className = cn(
              "scenario-card group flex flex-col gap-4 pb-2 border-b border-border/70 transition-colors duration-200",
              "hover:border-foreground/35"
            );
            return (
              <article key={scenario.id} className="flex min-w-0 flex-col">
                {scenario.photo ? (
                  <figure className="mb-3">
                    <div className="relative aspect-[16/10] overflow-hidden rounded-sm bg-muted">
                      <Image
                        src={scenario.photo.url}
                        alt={scenario.photo.alt}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-cover"
                      />
                    </div>
                    <figcaption className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                      {scenario.photo.credit && (
                        scenario.photo.creditHref ? (
                          <a href={scenario.photo.creditHref} target="_blank" rel="noopener noreferrer">
                            Автор фото: {scenario.photo.credit}
                          </a>
                        ) : `Автор фото: ${scenario.photo.credit}`
                      )}
                      {scenario.photo.credit && scenario.photo.licenseText ? " · " : ""}
                      {scenario.photo.licenseText && (
                        scenario.photo.licenseHref ? (
                          <a href={scenario.photo.licenseHref} target="_blank" rel="license noreferrer">
                            {scenario.photo.licenseText}
                          </a>
                        ) : scenario.photo.licenseText
                      )}
                    </figcaption>
                  </figure>
                ) : null}
                <Link
                  id={`scenario-${scenario.id}`}
                  href={scenario.href}
                  className={className}
                >
                  <div className="flex flex-col gap-3 flex-1">
                    <h3 className="type-h3 text-foreground">
                      {scenario.title}
                    </h3>
                    <p className="type-body-sm text-muted-foreground text-pretty">
                      {scenario.description}
                    </p>
                    {scenario.body ? (
                      <p className="type-body-sm whitespace-pre-line text-muted-foreground text-pretty">
                        {scenario.body}
                      </p>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-2 type-ui-label text-foreground mt-auto pt-2">
                    {scenario.ctaLabel}
                    <ArrowRight
                      size={14}
                      className="transition-transform duration-200 group-hover:translate-x-1"
                    />
                  </span>
                </Link>
                {scenario.relatedMaterials?.length ? (
                  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-b border-border/70 pb-3 text-xs">
                    {scenario.relatedMaterials.map((material) => (
                      <li key={`${material.type}:${material.href}`}>
                        <Link className="text-muted-foreground underline underline-offset-2 hover:text-foreground" href={material.href}>
                          {material.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
