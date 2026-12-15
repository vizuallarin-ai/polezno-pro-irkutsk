"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { HOME_COPY_DEFAULTS } from "@/lib/home-content";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type Stat = { value: string; label: string };
export type Review = {
  id: string;
  text: string;
  author: string;
  city?: string;
  photo?: { url?: string };
};

/** Trust without reviews: product approach, not invented guest quotes. */
interface SocialProofProps {
  stats?: Stat[];
  reviews?: Review[];
  reviewsTitle?: string;
  approachTitle?: string;
  approachHighlights?: string[];
}

export function SocialProof({
  stats,
  reviews,
  reviewsTitle = HOME_COPY_DEFAULTS.trustReviewsTitle,
  approachTitle = HOME_COPY_DEFAULTS.trustApproachTitle,
  approachHighlights = [...HOME_COPY_DEFAULTS.trustHighlights],
}: SocialProofProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const hasReviews = reviews && reviews.length > 0;
  const displayStats = stats && stats.length > 0 ? stats : [];

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (prefersReduced) return;

      const statsRow = sectionRef.current?.querySelector(".stats-row");
      const statItems = statsRow?.querySelectorAll(".stat-item");
      if (statsRow && statItems?.length) {
        gsap.from(statItems, {
          opacity: 0,
          y: 30,
          duration: 0.7,
          stagger: 0.1,
          ease: "power3.out",
          immediateRender: false,
          scrollTrigger: { trigger: statsRow, start: "top 85%" },
        });
      }

      const highlightsGrid = sectionRef.current?.querySelector(".highlights-grid");
      const highlightItems = highlightsGrid?.querySelectorAll(".highlight-item");
      if (highlightsGrid && highlightItems?.length) {
        gsap.from(highlightItems, {
          opacity: 0,
          y: 24,
          duration: 0.7,
          stagger: 0.1,
          ease: "power3.out",
          immediateRender: false,
          scrollTrigger: { trigger: highlightsGrid, start: "top 80%" },
        });
      }
    },
    { scope: sectionRef }
  );

  return (
    <section
      ref={sectionRef}
      className="section-pad"
      aria-labelledby="social-proof-heading"
      id="trust"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <h2
          id="social-proof-heading"
          className="type-section-title text-foreground mb-8 lg:mb-10"
        >
          {hasReviews ? reviewsTitle : approachTitle}
        </h2>

        <div
          className={
            displayStats.length > 0
              ? "stats-row grid grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-12 mb-16 lg:mb-20"
              : "hidden"
          }
        >
          {displayStats.map((stat) => (
            <div key={stat.label} className="stat-item">
              <p className="type-stat text-foreground mb-2">
                {stat.value}
              </p>
              <p className="type-body-sm text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>

        {hasReviews ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
            {reviews.map((review) => (
              <figure
                key={review.id}
                className="flex flex-col gap-5 border-t border-border pt-6"
              >
                <blockquote className="type-body text-foreground flex-1 text-pretty">
                  &ldquo;{review.text}&rdquo;
                </blockquote>
                <figcaption>
                  <p className="type-ui-label">{review.author}</p>
                  {review.city && (
                    <p className="type-meta text-muted-foreground mt-1">
                      {review.city}
                    </p>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div>
            <ul className="highlights-grid grid grid-cols-1 md:grid-cols-2 gap-x-12 lg:gap-x-20 gap-y-8">
              {approachHighlights.map((item) => (
                <li
                  key={item}
                  className="highlight-item flex items-start gap-4 type-body text-muted-foreground text-pretty"
                >
                  <span className="text-baikal mt-1 select-none" aria-hidden>
                    -
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <p className="type-meta text-muted-foreground mt-8 max-w-xl">
              Именные отзывы гостей появятся здесь, когда будут собраны с
              разрешением на публикацию - без выдуманных цитат.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
