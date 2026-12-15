import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getFeaturedPhotos } from "@/lib/photos";
import { EditorialPhotoGrid } from "@/components/visual/editorial-photo-grid";
import { PrelaunchState } from "@/components/prelaunch/prelaunch-state";
import type { PublicPhoto } from "@/types/photos";
import { HOME_COPY_DEFAULTS, type HomeCopy } from "@/lib/home-content";

export async function PhotosPreviewSection({
  photos: photosProp,
  copy = HOME_COPY_DEFAULTS,
}: {
  photos?: PublicPhoto[];
  copy?: Pick<HomeCopy, "photosEyebrow" | "photosTitle" | "photosDescription" | "photosCtaLabel">;
} = {}) {
  const photos = photosProp ?? (await getFeaturedPhotos(4));

  return (
    <section className="border-t border-border bg-background">
      <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">
              {copy.photosEyebrow}
            </p>
            <h2 className="type-section-title text-foreground mb-3">
              {copy.photosTitle}
            </h2>
            <p className="text-muted-foreground max-w-xl leading-relaxed">
              {copy.photosDescription}
            </p>
          </div>
          <Link
            href="/explore/photos"
            className="inline-flex h-11 items-center gap-2 border border-border px-6 text-sm font-medium hover:bg-muted transition-colors shrink-0"
          >
            {copy.photosCtaLabel}
            <ArrowRight size={14} />
          </Link>
        </div>
        {photos.length >= 1 ? (
          <EditorialPhotoGrid photos={photos} columns={4} priorityCount={0} />
        ) : (
          <PrelaunchState surface="photos" compact />
        )}
      </div>
    </section>
  );
}
