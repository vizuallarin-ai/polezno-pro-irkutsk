import Link from "next/link";
import { sectionMetadata } from "@/lib/seo-metadata";
import { formatRussianText } from "@/lib/typography/russian";
import {
  kinds,
  PAGE_SIZE,
  QUERY_LIMIT,
  rankCatalog,
  readOptions,
} from "@/lib/search/catalog";
import { loadCatalog } from "@/lib/search/load";

export const dynamic = "force-dynamic";
export const metadata = sectionMetadata("/search", {
  title: "Поиск по Иркутску",
  description:
    "Найти место, историю, экскурсию или раздел городского навигатора.",
  robots: { index: false, follow: true },
  referrer: "no-referrer",
});
type Params = Record<string, string | string[] | undefined>;
function backTo(q: string, type: string, page: number) {
  const u = new URLSearchParams();
  if (q) u.set("q", q);
  if (type) u.set("type", type);
  if (page > 1) u.set("page", String(page));
  return "/search" + (u.size ? "?" + u.toString() : "");
}
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const { query, type, page: requested } = readOptions(await searchParams);
  const started = Boolean(query || type);
  const { entries, limited, failed } = started
    ? await loadCatalog()
    : { entries: [], limited: false, failed: false };
  const ranked = started ? rankCatalog(entries, query, type) : [],
    pages = Math.max(1, Math.ceil(ranked.length / PAGE_SIZE));
  const page = Math.min(requested, pages),
    results = ranked.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    byId = new Map(entries.map((e) => [e.id, e]));
  return (
    <section
      className="sh-template mx-auto max-w-5xl px-5 pb-20 pt-32 sm:px-8"
      data-sh-template="public-search"
    >
      <p className="type-ui-label text-muted-foreground">Городской навигатор</p>
      <h1 className="type-page-title mt-3 mb-4 text-balance">
        Найти в Иркутске
      </h1>
      <p className="type-lead max-w-2xl">
        Места, экскурсии и истории о городе. Можно искать по названию или
        выбрать раздел.
      </p>
      <form
        action="/search"
        method="get"
        role="search"
        aria-label="Поиск по сайту"
        className="mt-8 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-end"
      >
        <label className="grid gap-1">
          <span className="type-ui-label">Что ищем?</span>
          <input
            type="search"
            name="q"
            maxLength={QUERY_LIMIT}
            defaultValue={query}
            placeholder="Например, Мавританский замок"
            className="min-w-0 min-h-12 rounded-[var(--sh-radius-media)] border border-border bg-background px-4"
          />
        </label>
        <label className="grid gap-1">
          <span className="type-ui-label">Раздел</span>
          <select
            name="type"
            defaultValue={type}
            className="min-h-12 rounded-[var(--sh-radius-media)] border border-border bg-background px-3"
          >
            <option value="">Все разделы</option>
            {Object.entries(kinds).map(([v, name]) => (
              <option key={v} value={v}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button className="sh-button sh-button--primary min-h-12" type="submit">
          Найти
        </button>
      </form>
      {!started ? (
        <div className="mt-8">
          <h2 className="type-section-title">С чего начать</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {(
              [
                ["place", "Места Иркутска"],
                ["article", "Истории города"],
                ["excursion", "Экскурсии с гидом"],
                ["passport", "Паспорт путешественника"],
              ] as const
            ).map(([key, label]) => (
              <li key={key}>
                <Link
                  prefetch={false}
                  className="sh-button sh-button--secondary"
                  href={backTo("", key, 1)}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-8" aria-labelledby="results-title">
          <h2 id="results-title" className="type-section-title">
            Результаты поиска
          </h2>
          {(failed || limited) && (
            <div className="mt-3 grid justify-items-start gap-2">
              <p role="status">
                {failed
                  ? "Часть разделов сейчас недоступна."
                  : "Показаны результаты из доступной части большого каталога."}
              </p>
              <Link prefetch={false} className="sh-button sh-button--secondary sh-search-recovery-link" href="/explore">
                Открыть городской навигатор
              </Link>
            </div>
          )}
          <p className="my-4 text-muted-foreground" aria-live="polite">
            {ranked.length
              ? "Найдено: " +
                ranked.length +
                (pages > 1 ? ". Страница " + page + " из " + pages : "")
              : failed || limited
                ? "В доступной части каталога совпадений нет."
                : "Ничего не найдено."}
          </p>
          {!ranked.length && (
            <div className="grid justify-items-start gap-2">
              <p>Попробуйте короткое название или другой раздел.</p>
              <Link prefetch={false} href="/search" className="sh-button sh-button--secondary sh-search-recovery-link">
                Сбросить поиск
              </Link>
            </div>
          )}
          <ul className="grid gap-4">
            {results.map((e) => {
              const linked = e.related
                .flatMap((id) => {
                  const target = byId.get(id);
                  return target ? [target] : [];
                })
                .slice(0, 3);
              return (
                <li
                  key={e.id}
                  className="rounded-[var(--sh-radius-media)] border border-border bg-card p-5 sm:p-6"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="type-ui-label text-muted-foreground">
                        {kinds[e.kind]}
                      </p>
                      <h3 className="sh-search-result-title mt-2">
                        {formatRussianText(e.title)}
                      </h3>
                      {e.description && (
                        <p className="type-body mt-2 max-w-prose">
                          {formatRussianText(e.description)}
                        </p>
                      )}
                    </div>
                    <Link
                      prefetch={false}
                      className="sh-button sh-button--primary sh-search-result-primary self-start sm:shrink-0"
                      href={e.href}
                      aria-label={`Открыть: ${formatRussianText(e.title)}`}
                    >
                      Открыть
                    </Link>
                  </div>
                  {linked.length > 0 && (
                    <div className="mt-5 border-t border-border pt-3">
                      <p className="type-ui-label text-muted-foreground">По теме</p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {linked.map((other) => (
                          <li key={other.id} className="min-w-0 max-w-full">
                            <Link
                              prefetch={false}
                              className="sh-button sh-button--secondary sh-search-related-link"
                              href={other.href}
                            >
                              {formatRussianText(other.title)}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {pages > 1 && (
            <nav
              aria-label="Страницы результатов"
              className="mt-6 flex flex-wrap gap-4"
            >
              {page > 1 && (
                <Link
                  prefetch={false}
                  href={backTo(query, type, page - 1)}
                  className="sh-button sh-button--secondary"
                >
                  Предыдущая
                </Link>
              )}
              {page < pages && (
                <Link
                  prefetch={false}
                  href={backTo(query, type, page + 1)}
                  className="sh-button sh-button--secondary"
                >
                  Следующая
                </Link>
              )}
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
