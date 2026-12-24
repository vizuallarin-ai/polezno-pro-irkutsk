import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  formatProductPrice,
  type SouvenirProduct,
} from "@/lib/souvenirs-types";
import { CityImage } from "./city-image";
import { resolveVisualImage } from "@/lib/visual-assets";

export function SouvenirVisualCard({ product }: { product: SouvenirProduct }) {
  const showStockBadge =
    product.stockStatus !== "in_stock" && product.stockStatus !== "by_request";

  const visual = resolveVisualImage({
    coverUrl: product.imageUrl,
    fallback: "souvenir",
    alt: product.imageAlt || product.title,
  });

  return (
    <Link
      href={`/souvenirs/${product.slug}`}
      className="sh-story-tile sh-card-interaction group flex min-w-0 flex-col rounded-[var(--sh-radius-card-a)]"
      aria-label={product.title}
    >
      <div className="relative mb-5 overflow-hidden">
        <CityImage
          src={visual.src}
          alt={visual.alt}
          aspectRatio="square"
          sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
          className="city-card overflow-hidden"
          rounded
        />
        {showStockBadge && (
          <div className="absolute top-3 left-3 z-10">
            <Badge variant="outline" className="type-caption bg-background/90">
              {product.stockLabel}
            </Badge>
          </div>
        )}
      </div>
      <p className="type-meta uppercase text-muted-foreground mb-2">
        {product.categoryLabel}
        {!product.isOwnMerch && product.maker
          ? ` · ${product.maker.title}`
          : ""}
      </p>
      <p className="sh-card-title type-h3 mb-2 text-pretty leading-snug text-foreground">
        {product.title}
      </p>
      {product.shortDescription && (
        <p className="type-body-sm text-muted-foreground line-clamp-2 mb-3">
          {product.shortDescription}
        </p>
      )}
      <p className="type-ui-label mt-auto">
        {formatProductPrice(product)}
      </p>
    </Link>
  );
}
