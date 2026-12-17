import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getFeaturedExploreMaterials } from "@/lib/explore";
import { ExploreMaterialCard } from "@/components/explore/explore-material-card";
import { CTA } from "@/lib/cta-constants";
import { HOME_COPY_DEFAULTS, type HomeCopy } from "@/lib/home-content";

/**
 * Home DISCOVER rail — only renders when real published articles exist.
 * Never fabricates editorial cards.
 */
export async function ExplorePreviewSection({
  limit = 3,
  copy = HOME_COPY_DEFAULTS,
}: {
  limit?: number;
  copy?: Pick<HomeCopy, "exploreEyebrow" | "exploreTitle" | "exploreDescription" | "exploreCtaLabel">;
}) {
  const materials = await getFeaturedExploreMaterials(limit);
  if (materials.length === 0) return null;

  return (
    <section
      className="section-pad"
      aria-labelledby="home-explore-heading"
      id="discover"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="sh-section-heading mx-auto mb-10 flex max-w-3xl flex-col items-center text-center lg:mb-12">
          <div className="flex flex-col items-center">
            <p className="type-eyebrow text-muted-foreground mb-3">
              {copy.exploreEyebrow}
            </p>
            <h2
              id="home-explore-heading"
              className="type-section-title text-foreground"
            >
              {copy.exploreTitle}
            </h2>
            <p className="type-body-sm text-muted-foreground mt-3 text-pretty max-w-xl">
              {copy.exploreDescription}
            </p>
          </div>
          <Link
            href={CTA.mapExplore.href}
            className="cta-ghost type-button mt-3 inline-flex items-center justify-center self-center"
          >
            {copy.exploreCtaLabel || CTA.mapExplore.label}
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          {materials.map((material) => (
            <ExploreMaterialCard key={material.id} material={material} />
          ))}
        </div>
      </div>
    </section>
  );
}
