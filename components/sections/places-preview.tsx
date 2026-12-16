import Link from "next/link";
import { ARTICLE_PUBLISHED_WHERE } from "@/lib/cms-filters";
import { formatRussianText } from "@/lib/typography/russian";
import { selectHomePlaces } from "@/lib/home-places";

/** Saving the homepage selection is the explicit publication decision for Places. */
export async function PlacesPreviewSection() {
  if (!process.env.DATABASE_URL) return null;
  const { getPayloadClient } = await import("@/lib/payload");
  const payload = await getPayloadClient();
  const [settings, result] = await Promise.all([
    payload.findGlobal({ slug: "site-settings", depth: 2, overrideAccess: true }),
    payload.find({ collection: "articles", where: ARTICLE_PUBLISHED_WHERE, draft: false,
      depth: 1, limit: 100, overrideAccess: true }),
  ]);
  const sections = settings.homeContent?.sections as {
    places?: Array<number | { id: number; title: string; address?: string | null; description?: string | null }> | null;
  } | undefined;
  const selected = sections?.places || [];
  const places = selectHomePlaces(selected, result.docs);
  return (
    <section className="section-pad" id="home-places" aria-labelledby="home-places-heading">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <h2 id="home-places-heading" className="type-section-title">Достопримечательности</h2>
        {places.length ? <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {places.map((place) => (
            <article key={place.id} className="min-w-0 border-t border-border pt-5">
              <h3 className="type-editorial">{formatRussianText(place.title)}</h3>
              {place.address && <p className="mt-3 text-muted-foreground">{formatRussianText(place.address)}</p>}
              {place.description && <p className="mt-3 text-muted-foreground">{formatRussianText(place.description)}</p>}
              {place.slug && <Link className="mt-5 inline-block border-b border-foreground" href={`/explore/${encodeURIComponent(place.slug)}`}>
                {formatRussianText(`История места: ${place.story}`)}
              </Link>}
            </article>
          ))}
        </div> : <p className="mt-6 text-muted-foreground">Узнайте больше об Иркутске в <Link className="underline" href="/explore">историях города</Link>.</p>}
      </div>
    </section>
  );
}
