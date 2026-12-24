import { ManagedText } from "@/components/cms/managed-text";
import Link from "next/link";
import { discovery } from "@/lib/discovery";
import { formatRussianText } from "@/lib/typography/russian";

export async function PlaceLinks({ kind, slug }: {
  kind: "photos" | "articles" | "excursions" | "walks";
  slug: string;
}) {
  const matches = (await discovery()).filter(item => item[kind].some(doc => doc.slug === slug));
  if (!matches.length) return null;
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
