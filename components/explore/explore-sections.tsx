import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getFeaturedPhotos } from "@/lib/photos";
import { EditorialPhotoGrid } from "@/components/visual/editorial-photo-grid";
import { buildContactHref } from "@/lib/cta-constants";

export async function ExplorePhotoSection() {
  const photos = await getFeaturedPhotos(3);

  if (photos.length >= 2) {
    return (
      <section
        className="mb-24"
        aria-labelledby="explore-photos-heading"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">
              Фотоархив
            </p>
            <h2
              id="explore-photos-heading"
              className="type-section-title"
            >
              <ManagedText field="explore_exploresection_01" />
            </h2>
            <p className="text-muted-foreground max-w-lg leading-relaxed mt-2">
              <ManagedText field="explore_exploresection_02" />
            </p>
          </div>
          <Link
            href="/explore/photos"
            className="inline-flex items-center gap-2 text-sm font-medium text-foreground hover:opacity-80 transition-opacity shrink-0"
          >
            Смотреть фото
            <ArrowRight size={14} />
          </Link>
        </div>
        <EditorialPhotoGrid photos={photos} columns={3} priorityCount={0} />
      </section>
    );
  }

  return <ExplorePhotoPlaceholder />;
}

export function ExplorePhotoPlaceholder() {
  return (
    <section
      className="mb-24 border border-border bg-card p-10 lg:p-14"
      aria-labelledby="explore-photos-heading"
    >
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">
        Фотоархив
      </p>
      <h2
        id="explore-photos-heading"
        className="type-section-title mb-3"
      >
        <ManagedText field="explore_exploresection_01" />
      </h2>
      <p className="text-muted-foreground max-w-lg leading-relaxed mb-6">
        <ManagedText field="explore_exploresection_02" /> <ManagedText field="explore_exploresection_03" />
      </p>
      <Link
        href="/explore/photos"
        className="inline-flex items-center gap-2 text-sm font-medium text-foreground hover:opacity-80 transition-opacity"
      >
        Смотреть фото
        <ArrowRight size={14} />
      </Link>
    </section>
  );
}

export function ExploreBottomCta() {
  return (
    <section
      className="bg-card border border-border p-8 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
      aria-labelledby="explore-cta-heading"
    >
      <div>
        <h2
          id="explore-cta-heading"
          className="text-xl font-medium tracking-tight mb-2"
        >
          <ManagedText field="explore_exploresection_04" />
        </h2>
        <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
          <ManagedText field="explore_exploresection_05" />
        </p>
      </div>
      <Link
        href={buildContactHref({
          intent: "explore",
          sourceBlock: "explore-bottom",
        })}
        className="inline-flex h-11 items-center gap-2 bg-foreground text-primary-foreground px-6 text-sm font-medium hover:bg-foreground/90 transition-colors shrink-0"
      >
        Подобрать мне прогулку
        <ArrowRight size={14} />
      </Link>
    </section>
  );
}
