import type { Where } from "payload";
import { addCalendarDays, irkutskDay, irkutskMidnight } from "@/lib/events/calendar";
import { eventWindow, FRESHNESS_POLICY, freshArticle, freshEvent, freshPress, selectFreshness, type FreshCard, type FreshKind, type FreshSource, type FreshnessResult } from "./policy";

const PAGE_SIZE = 50, MAX_PAGES = 4;
type Page<T> = { docs: readonly T[]; hasNextPage: boolean; page?: number | null; };
/** Explicit failure/limit state; a failing page never yields an invented complete count. */
export async function collectFreshSource<T>(kind: FreshKind, fetchPage: (page: number, limit: number) => Promise<Page<T>>, project: (row: T) => FreshCard | undefined): Promise<FreshSource> {
  const cards: FreshCard[] = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await fetchPage(page, PAGE_SIZE);
      if (!Array.isArray(result.docs) || result.docs.length > PAGE_SIZE || typeof result.hasNextPage !== "boolean" ||
        (result.page != null && result.page !== page) || (result.hasNextPage && result.docs.length === 0)) {
        return { kind, state: cards.length ? "limited" : "unavailable", cards };
      }
      const projected = result.docs.flatMap(row => { const card = project(row); return card ? [card] : []; });
      cards.push(...projected);
      if (!result.hasNextPage) return { kind, state: "ready", cards };
    }
    return { kind, state: "limited", cards };
  } catch {
    return { kind, state: cards.length ? "limited" : "unavailable", cards };
  }
}
export function freshnessEventWhere(now: Date): Where {
  const { start, end } = eventWindow(now);
  return { and: [{ status: { equals: "published" } }, { startDate: { less_than: end } },
    { or: [{ startDate: { greater_than_equal: start } }, { endDate: { greater_than_equal: start } }] }] };
}
export function freshnessArticleWhere(now: Date): Where {
  // Date-only legacy values may be at city midnight; precise acceptance is in the projector.
  const since = irkutskMidnight(addCalendarDays(irkutskDay(now), -FRESHNESS_POLICY.editorialDays - 1));
  return { and: [{ status: { equals: "published" } }, { _status: { equals: "published" } },
    { publishedAt: { greater_than_equal: since } }, { publishedAt: { less_than_equal: now.toISOString() } }] };
}
const deferredRoute: FreshSource = { kind: "route", state: "deferred", cards: [] };
const unavailable = (kind: FreshKind): FreshSource => ({ kind, state: "unavailable", cards: [] });
/** Source failures are independent; never claim all sources ready when one rejects. */
export async function resolveFreshnessSources(loaders: Record<"event" | "article" | "press", () => Promise<FreshSource>>): Promise<FreshnessResult> {
  const kinds = ["event", "article", "press"] as const;
  const each = await Promise.allSettled(kinds.map(kind => Promise.resolve().then(loaders[kind])));
  return selectFreshness([...each.map((result, i) => result.status === "fulfilled" && result.value.kind === kinds[i] ? result.value : unavailable(kinds[i])), deferredRoute]);
}
/** Server only. Not wired into Home until NF1-3 are reviewed. No cache/demo/real write.
 * Anonymous source queries explicitly disable override; press is the existing narrowly
 * privileged published-project projection, never a general raw PassportPages query.
 */
export async function getHomeFreshness(now: Date = new Date()): Promise<FreshnessResult> {
  if (!Number.isFinite(now.getTime()) || !process.env.DATABASE_URL) return selectFreshness([unavailable("event"), unavailable("article"), unavailable("press"), deferredRoute]);
  const events = async (): Promise<FreshSource> => {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    return collectFreshSource("event", (page, limit) => payload.find({
      collection: "events", where: freshnessEventWhere(now), page, limit, depth: 1,
      overrideAccess: false, draft: false, sort: ["startDate", "id"],
      select: { status: true, title: true, slug: true, category: true, startDate: true, endDate: true,
        venue: true, address: true, price: true, description: true, coverImage: true, seo: true },
    }), row => freshEvent(row, now));
  };
  const articles = async (): Promise<FreshSource> => {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    return collectFreshSource("article", (page, limit) => payload.find({
      collection: "articles", where: freshnessArticleWhere(now), page, limit, depth: 1,
      overrideAccess: false, draft: false, sort: ["-publishedAt", "id"],
      select: { status: true, _status: true, title: true, slug: true, excerpt: true, category: true,
        publishedAt: true, coverImage: true, coverUrl: true, seo: true },
    }), row => freshArticle(row, now));
  };
  const press = async (): Promise<FreshSource> => {
    const { getPublicPress } = await import("@/lib/public-press");
    const data = await getPublicPress();
    if (data.unavailable) return unavailable("press");
    // Existing single project row may contain historical press items; bound projection work.
    const limit = PAGE_SIZE * MAX_PAGES;
    const cards = data.items.slice(0, limit).flatMap(row => { const card = freshPress(row, now); return card ? [card] : []; });
    return { kind: "press", state: data.items.length > limit ? "limited" : "ready", cards };
  };
  return resolveFreshnessSources({ event: events, article: articles, press });
}