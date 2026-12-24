import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";
import Image from "next/image";
import type { PassportMedia } from "@/lib/passport-media";
import { publishedPassportMedia } from "@/lib/passport-media";

export function PassportMediaSection({ enabled, items }: { enabled: boolean; items: PassportMedia[] }) {
  const publications = publishedPassportMedia(enabled, items);
  if (!publications.length) return null;
  return (
    <section aria-labelledby="passport-media-heading" className="mx-auto max-w-7xl px-6 py-12 lg:px-8 lg:py-16">
      <h2 id="passport-media-heading" className="type-section-title"><ManagedText field="passport_press_heading" /></h2>
      <p className="mt-4 max-w-2xl text-muted-foreground"><ManagedText field="passport_passportmedia_01" /></p>
      <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {publications.map((item, index) => (
          <article key={item.url + index} className="flex min-w-0 flex-col rounded-[var(--sh-radius-card-a)] border border-border bg-card p-5 md:p-6">
            {item.image?.url && <div className="relative mb-4 aspect-video overflow-hidden rounded-[var(--sh-radius-media)]"><Image src={item.image.url} alt={item.image.alt || item.title || item.outlet} fill sizes="(min-width:1280px) 360px, (min-width:768px) 45vw, 90vw" className="object-cover" /></div>}
            <p className="type-editorial text-baikal">{formatRussianText(item.outlet)}</p>
            {item.publishedAt && Number.isFinite(Date.parse(item.publishedAt)) && <time className="mt-2 text-sm text-muted-foreground" dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleDateString("ru-RU", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })}</time>}
            <h3 className="mt-4 text-lg font-medium leading-snug text-balance">{formatRussianText(item.title || "")}</h3>
            {item.description && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{formatRussianText(item.description)}</p>}
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="sh-context-action mt-auto pt-5 text-sm text-baikal">{item.type === "video" ? "Смотреть сюжет" : "Читать публикацию"} <span aria-label="на внешнем сайте">↗</span></a>
          </article>
        ))}
      </div>
    </section>
  );
}