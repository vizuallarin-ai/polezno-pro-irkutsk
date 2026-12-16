import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ExploreMaterialCard } from "@/components/explore/explore-material-card";
import { ExploreRoutesPreview } from "@/components/explore/explore-routes-preview";
import {
  ExploreBottomCta,
  ExplorePhotoSection,
} from "@/components/explore/explore-sections";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import {
  EXPLORE_CATEGORIES,
  EXPLORE_H1,
  EXPLORE_PAGE_DESCRIPTION,
  EXPLORE_PAGE_TITLE,
  EXPLORE_SUBTITLE,
} from "@/lib/explore-constants";
import { getFeaturedExploreMaterials } from "@/lib/explore";
import { getRoutesForMap } from "@/lib/routes";

export const metadata: Metadata = {
  title: EXPLORE_PAGE_TITLE,
  description: EXPLORE_PAGE_DESCRIPTION,
  alternates: { canonical: "/explore" },
  openGraph: {
    title: EXPLORE_PAGE_TITLE,
    description: EXPLORE_PAGE_DESCRIPTION,
    url: "/explore",
  },
};

export default async function ExplorePage() {
  const [materials, { routes }] = await Promise.all([
    getFeaturedExploreMaterials(6),
    getRoutesForMap(),
  ]);

  const routePreview = routes.slice(0, 4);

  return (
    <div className="pt-24 sh-template" data-sh-template="article-index">
      <div className="mx-auto max-w-7xl px-6 lg:px-8 py-16">
        <header className="mb-16 max-w-3xl">
          <p className="type-eyebrow text-muted-foreground mb-4">
            База знаний
          </p>
          <h1 className="type-page-title text-foreground mb-4">
            {EXPLORE_H1}
          </h1>
          <p className="type-lead text-muted-foreground">
            {EXPLORE_SUBTITLE}
          </p>
        </header>

        <section id="places" className="mb-24" aria-labelledby="explore-categories-heading">
          <h2 id="explore-categories-heading" className="sr-only">
            Категории
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-px bg-border">
            {EXPLORE_CATEGORIES.map((cat) => (
              <Link
                key={cat.slug}
                href={`/explore/${cat.slug}`}
                className="group relative aspect-square overflow-hidden bg-background hover:z-10"
                aria-label={cat.label}
              >
                <Image
                  src={cat.image}
                  alt=""
                  fill
                  className="object-cover opacity-35 group-hover:opacity-55 transition-opacity duration-300"
                  sizes="(max-width: 768px) 50vw, 20vw"
                />
                <div className="absolute inset-0 flex flex-col justify-end p-4 bg-gradient-to-t from-background/90 via-background/20 to-transparent">
                  <p className="text-sm font-medium text-foreground leading-snug">
                    {cat.label}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed line-clamp-2">
                    {cat.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {materials.length > 0 && (
          <section className="mb-24" aria-labelledby="explore-featured-heading">
            <h2
              id="explore-featured-heading"
              className="type-section-system text-foreground mb-10"
            >
              Избранные материалы
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
              {materials.map((material) => (
                <ExploreMaterialCard key={material.id} material={material} />
              ))}
            </div>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/about"
                className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Как устроен подход автора
              </Link>
              <Link
                href="/contact?intent=explore&sourceBlock=explore-featured#lead-form"
                className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Подобрать мне прогулку
              </Link>
            </div>
          </section>
        )}

        <ExploreRoutesPreview routes={routePreview} />
        <ExplorePhotoSection />
        <ExploreBottomCta />
        <ContactCtaSection variant="explore" sourceType="explore" sourceBlock="explore-index" />
      </div>
    </div>
  );
}
