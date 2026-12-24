import { ManagedText } from "@/components/cms/managed-text";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/souvenirs/product-card";
import { getFeaturedProducts } from "@/lib/souvenirs";
import { PrelaunchState } from "@/components/prelaunch/prelaunch-state";
import { HOME_COPY_DEFAULTS, type HomeCopy } from "@/lib/home-content";

export async function SouvenirsPreviewSection({
  copy = HOME_COPY_DEFAULTS,
}: {
  copy?: Pick<HomeCopy, "souvenirsEyebrow" | "souvenirsTitle" | "souvenirsDescription" | "souvenirsCtaLabel">;
} = {}) {
  const products = await getFeaturedProducts(4);

  return (
    <section className="border-t border-border bg-background">
      <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-20">
        <div className="sh-section-heading mx-auto mb-8 flex max-w-3xl flex-col items-center text-center">
          <div className="flex flex-col items-center">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">
              {copy.souvenirsEyebrow}
            </p>
            <h2 className="type-section-title text-foreground mb-3">
              <ManagedText field="home_souvenirsprevi_01" />
            </h2>
            {copy.souvenirsTitle && copy.souvenirsTitle !== "Иркутский мерч и сувениры" && (
              <p className="type-editorial mb-3">{copy.souvenirsTitle}</p>
            )}
            <p className="text-muted-foreground max-w-xl leading-relaxed">
              {copy.souvenirsDescription}
            </p>
          </div>
          <Link
            href="/souvenirs"
              className="sh-button sh-button--secondary mt-2 inline-flex min-h-12 items-center gap-2 px-6 text-sm font-medium transition-colors"
          >
            {copy.souvenirsCtaLabel}
            <ArrowRight size={14} />
          </Link>
        </div>
        {products.length >= 1 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <PrelaunchState surface="souvenirs" compact headingLevel="h3" className="sh-store-empty sh-store-empty--preview" />
        )}
      </div>
    </section>
  );
}
