import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CityImage } from "./city-image";
import { exploreCategoryLabel } from "@/lib/explore-constants";
import { resolveVisualImage } from "@/lib/visual-assets";
import type { ExploreMaterialView } from "@/lib/explore";

export function MaterialVisualCard({
  material,
  photoCredit,
}: {
  material: ExploreMaterialView;
  photoCredit?: string;
}) {
  const visual = resolveVisualImage({
    coverUrl: material.coverUrl,
    fallback: "explore",
    alt: material.title,
  });

  return (
    <Link
      href={`/explore/${material.slug}`}
      className="sh-story-tile sh-card-interaction group flex min-w-0 flex-col rounded-[var(--sh-radius-card-a)]"
    >
      <div className="relative mb-4">
        <CityImage
          src={visual.src}
          editorialCrop={material.editorialCrop}
          credit={photoCredit}
          creditLinked
          alt={visual.alt}
          aspectRatio="4/3"
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="border border-border city-card"
          rounded
        />
        {material.isHiddenGem && (
          <div className="absolute top-3 left-3 z-10">
            <Badge variant="ice">Неочевидное</Badge>
          </div>
        )}
      </div>
      <p className="type-meta text-muted-foreground mb-2">
        {exploreCategoryLabel(material.category)}
        {material.authorName ? ` · ${material.authorName}` : ""}
        {material.readTime ? ` · ${material.readTime} мин` : ""}
      </p>
      <h3 className="sh-card-title type-editorial text-balance text-foreground">
        {material.title}
      </h3>
      {material.subtitle && <p className="e5-story-deck">{material.subtitle}</p>}
      {material.excerpt && (
        <p className="type-body-sm text-muted-foreground mt-2 line-clamp-2">
          {material.excerpt}
        </p>
      )}
    </Link>
  );
}
