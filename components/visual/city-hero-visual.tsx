"use client";
import { useManagedText } from "@/components/cms/managed-text";

import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { CityImage } from "./city-image";
import { cn } from "@/lib/utils";
import { CITY_HISTORY_HREF } from "@/lib/brand-constants";
import { trackAnalyticsEvent } from "@/lib/analytics-events";
import type { ResponsiveImagePosition } from "@/lib/image-art-direction";

export type HeroCta = {
  label: string;
  href: string;
  sourceBlock?: string;
  variant?: "primary" | "secondary";
};

export type CityHeroVisualProps = {
  badge?: string;
  title?: string;
  titleField?: string;
  subtitle?: string;
  subtitleField?: string;
  description?: string;
  ctas?: HeroCta[];
  imageSrc?: string | null;
  imageAlt?: string;
  imageObjectPosition?: ResponsiveImagePosition;
  caption?: string;
  credit?: string;
  creditHref?: string;
  licenseText?: string;
  licenseHref?: string;
  year?: string | number;
  place?: string;
  className?: string;
};

function renderTitle(title: string) {
  if (!title.includes("\n") && title.trim().replace(/\s+/g, " ") === "Иркутск без штампов") {
    return (
      <>
        <span className="block">
          <Link
            href={CITY_HISTORY_HREF}
            className="underline-offset-4 hover:underline"
          >
            Иркутск
          </Link>
        </span>
        <span className="block">без штампов</span>
      </>
    );
  }
  if (!title.includes("\n") && title.trim().replace(/\s+/g, " ") === "Здесь про любовь к Иркутску") {
    return (
      <>
        Здесь про любовь к{"\u00a0"}
        <Link href={CITY_HISTORY_HREF} className="underline-offset-4 hover:underline">
          Иркутску
        </Link>
      </>
    );
  }
  if (!title.includes("Иркутск")) return title;
  const [before, ...rest] = title.split("Иркутск");
  const after = rest.join("Иркутск");
  return (
    <>
      {before}
      <Link
        href={CITY_HISTORY_HREF}
        className="underline-offset-4 hover:underline"
      >
        Иркутск
      </Link>
      {after}
    </>
  );
}

export function CityHeroVisual({
  badge = "Авторский навигатор",
  title = "Иркутск без штампов",
  subtitle = "Маршруты, экскурсии и подборка мест - от Алёны Ямщиковой, которая живёт в этом городе.",
  description,
  titleField,
  subtitleField,
  ctas = [],
  imageSrc = "/images/explore-history.svg",
  imageAlt = "Иркутск - вид города",
  imageObjectPosition,
  caption,
  credit,
  creditHref,
  licenseText,
  licenseHref,
  year,
  place,
  className,
}: CityHeroVisualProps) {
  const visibleTitle = useManagedText(titleField, title);
  const visibleSubtitle = useManagedText(subtitleField, subtitle);
  return (
    <section
      className={cn(
        "grain relative flex min-h-[100svh] items-end overflow-hidden bg-city-ink",
        className
      )}
      aria-label="Добро пожаловать в Иркутск"
    >
      {imageSrc ? <div className="absolute inset-0">
        <CityImage
          src={imageSrc}
          alt={imageAlt}
          aspectRatio="auto"
          className="h-full w-full"
          imageClassName="opacity-80 scale-105"
          objectPosition={imageObjectPosition}
          sizes="100vw"
          priority
          overlay
          caption={caption}
          credit={credit}
          creditHref={creditHref}
          licenseText={licenseText}
          licenseHref={licenseHref}
          year={year}
          place={place}
          captionClassName="px-6 pb-4 lg:px-8 lg:pb-6"
        />
      </div> : null}

      {imageSrc ? <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-city-ink/90 via-city-ink/35 to-city-ink/20" /> : null}

      <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-28 pt-32 lg:px-8 lg:pb-36 lg:pt-40">
        <div className="max-w-[min(100%,42rem)]">
          <p className="mb-6 type-eyebrow text-primary-foreground/55">
            {badge}
          </p>
          <h1 className="city-hero-title type-display-xl text-primary-foreground">
            {renderTitle(visibleTitle)}
          </h1>
          <p className="mt-8 max-w-lg type-lead text-primary-foreground/75">
            {visibleSubtitle}
          </p>
          {description && <p className="mt-5 max-w-xl type-body text-primary-foreground/80">{description}</p>}
          {ctas.length > 0 && (
            <div className="mt-12 flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4">
              {ctas.map((cta) => (
                <Link
                  key={cta.href + cta.label}
                  href={cta.href}
                  onClick={() => {
                    const isBusiness = cta.href.startsWith("/business");
                    trackAnalyticsEvent(
                      isBusiness ? "business_cta_click" : "hero_cta_click",
                      {
                        sourceBlock: cta.sourceBlock ?? "hero",
                        cta: cta.label,
                        path: cta.href,
                      }
                    );
                  }}
                  className={
                    cta.variant === "primary"
                      ? "cta-label cta-label-wrap-sm cta-on-dark-primary type-button"
                      : "cta-label cta-label-wrap-sm cta-on-dark-secondary type-button"
                  }
                >
                  {cta.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() =>
          window.scrollBy({ top: window.innerHeight, behavior: "smooth" })
        }
        className="absolute bottom-8 right-8 z-10 hidden md:flex flex-col items-center gap-2 text-primary-foreground/40 hover:text-primary-foreground/80 transition-colors duration-300"
        aria-label="Прокрутить вниз"
      >
        <span className="type-caption uppercase tracking-[0.2em]">Смотреть</span>
        <ArrowDown size={14} className="opacity-80" />
      </button>
    </section>
  );
}
