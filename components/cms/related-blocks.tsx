import { ManagedText } from "@/components/cms/managed-text";
import Link from "next/link";
import Image from "next/image";
import { MapPin, Compass } from "lucide-react";
import { resolveExploreCommercialHref } from "@/lib/cta-constants";

type RouteRef = {
  slug: string;
  title: string;
  description?: string | null;
  coverImage?: { url?: string; alt?: string } | null;
};

type ExcursionRef = {
  slug: string;
  title: string;
  shortDescription?: string | null;
  cover?: { url?: string } | null;
  coverUrl?: string | null;
  price?: number | null;
};

export function RelatedRouteBlock({ route, intro }: { route: RouteRef; intro?: string | null }) {
  const cover = route.coverImage?.url;

  return (
    <aside className="mt-8 pt-5 border-t border-border">
      <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
        <MapPin size={16} className="text-baikal" />
        <ManagedText field="explore_relatedblocks_01" />
      </h2>
      {intro?.trim() && <p className="mb-3 text-sm text-muted-foreground">{intro}</p>}
      <Link
        href={`/map/${route.slug}`}
        className="group flex gap-4 items-start border border-border p-4 hover:bg-card transition-colors duration-200"
      >
        {cover && (
          <div className="relative w-24 h-24 shrink-0 overflow-hidden bg-muted rounded-[var(--sh-radius-media)]">
            <Image
              src={cover}
              alt={route.coverImage?.alt || route.title}
              fill
              className="object-cover"
              sizes="96px"
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground group-hover:text-baikal transition-colors">
            {route.title}
          </p>
          {route.description && (
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
              {route.description}
            </p>
          )}
        </div>
      </Link>
    </aside>
  );
}

export function RelatedExcursionBlock({
  excursion,
  intro,
}: {
  excursion: ExcursionRef;
  intro?: string | null;
}) {
  const cover = excursion.cover?.url || excursion.coverUrl;

  return (
    <aside className="mt-8 pt-5 border-t border-border">
      <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
        <Compass size={16} className="text-baikal" />
        <ManagedText field="explore_relatedblocks_02" />
      </h2>
      {intro?.trim() && <p className="mb-3 text-sm text-muted-foreground">{intro}</p>}
      <Link
        href={`/excursions/${excursion.slug}`}
        className="group flex gap-4 items-start border border-border p-4 hover:bg-card transition-colors duration-200"
      >
        {cover && (
          <div className="relative w-24 h-24 shrink-0 overflow-hidden bg-muted rounded-[var(--sh-radius-media)]">
            <Image src={cover} alt={excursion.title} fill className="object-cover" sizes="96px" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground group-hover:text-baikal transition-colors">
            {excursion.title}
          </p>
          {excursion.shortDescription && (
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
              {excursion.shortDescription}
            </p>
          )}
          {excursion.price != null && excursion.price > 0 && (
            <p className="text-sm font-medium mt-2">
              от {excursion.price.toLocaleString("ru-RU")} ₽
            </p>
          )}
        </div>
      </Link>
    </aside>
  );
}

export function ArticleCtaBlock({
  ctaText,
  ctaLink,
  relatedRouteSlug,
  relatedExcursionSlug,
  articleSlug,
  hasExperiences = false,
}: {
  ctaText?: string | null;
  ctaLink?: string | null;
  relatedRouteSlug?: string | null;
  relatedExcursionSlug?: string | null;
  articleSlug?: string | null;
  hasExperiences?: boolean;
}) {
  const resolved = resolveExploreCommercialHref({
    relatedRouteSlug,
    relatedExcursionSlug,
    articleSlug,
    ctaLink,
  });

  const isDesire =
    resolved.kind === "route" || resolved.kind === "excursion";
  const text =
    ctaText?.trim() ||
    (isDesire
      ? "Хотите увидеть это вживую?"
      : hasExperiences
        ? "Готовы подобрать прогулку под ваш визит?"
        : "Хотите пройти Иркутск с автором навигатора?");
  const support = isDesire
    ? "Откройте связанный опыт или оставьте заявку на прогулку с Алёной."
    : hasExperiences
      ? "Можно сначала посмотреть маршруты - или сразу попросить подобрать формат."
      : "Маршруты на сайте ещё наполняются. Заявка поможет согласовать индивидуальную прогулку.";

  return (
    <div className="mt-8 bg-card p-[min(1.25rem,20px)] flex min-w-0 flex-col md:flex-row md:flex-wrap items-start md:items-center justify-between gap-6">
      <div className="min-w-0 max-w-full [overflow-wrap:anywhere] [hyphens:auto] md:flex-[1_1_12rem]">
        <p className="text-sm font-medium mb-1">{text}</p>
        <p className="text-sm text-muted-foreground">{support}</p>
      </div>
      <div className="flex min-w-0 max-w-full flex-col sm:flex-row sm:flex-wrap gap-3 w-full md:w-auto md:flex-[0_1_auto]">
        {hasExperiences && !isDesire ? (
          <Link
            href="/map"
            className="inline-flex min-h-[44px] min-w-0 max-w-full whitespace-normal [overflow-wrap:anywhere] [hyphens:auto] py-2 items-center justify-center gap-2 border border-border px-[min(1.5rem,6vw,24px)] text-sm font-medium hover:bg-muted transition-colors duration-200"
          >
            Смотреть маршруты
          </Link>
        ) : null}
        <Link
          href={resolved.href}
          className="inline-flex min-h-[44px] min-w-0 max-w-full whitespace-normal [overflow-wrap:anywhere] [hyphens:auto] py-2 items-center justify-center gap-2 bg-foreground text-primary-foreground px-[min(1.5rem,6vw,24px)] text-sm font-medium hover:bg-foreground/90 transition-colors duration-200"
        >
          {resolved.label}
        </Link>
      </div>
    </div>
  );
}
