import { ManagedText } from "@/components/cms/managed-text";
import Link from "next/link";
import { discovery } from "@/lib/discovery";
import { formatRussianText } from "@/lib/typography/russian";

export async function PlaceLinks({ kind, slug, presentation = "default" }: {
  kind: "photos" | "articles" | "excursions" | "walks";
  slug: string;
  presentation?: "default" | "article-context";
}) {
  const matches = (await discovery()).filter(item => item[kind].some(doc => doc.slug === slug));
  if (!matches.length) return null;
  if (presentation === "article-context") {
    return (
      <div data-article-place-context className="grid gap-2 border-t border-border pt-3">
        <h2 className="type-meta">Место этой истории</h2>
        {matches.slice(0, 3).map(({ place }) => (
          <Link key={place.id} href={`/places/${place.slug}`} className="sh-button sh-button--secondary min-h-11 max-w-full w-fit text-left justify-start! whitespace-normal break-words">
            Карточка места: {formatRussianText(place.title)}
          </Link>
        ))}
      </div>
    );
  }
  return (
    <aside className="mx-auto my-10 w-full max-w-7xl border-y border-border px-6 py-6 lg:px-8">
      <h2 className="type-eyebrow text-muted-foreground"><ManagedText field="explore_placelinks_01" /></h2>
      {matches.slice(0, 3).map(({ place }) => (
        <Link key={place.id} href={`/places/${place.slug}`} className="type-editorial mt-3 block py-2 hover:underline">
          {formatRussianText(place.title)} →
        </Link>
      ))}
    </aside>
  );
}
