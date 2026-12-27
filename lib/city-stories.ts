import { EXPLORE_CATEGORIES, LEGACY_ARTICLE_CATEGORY_LABELS, exploreCategoryLabel, isExploreCategorySlug } from "./explore-constants";

export const CITY_STORIES_PATH = "/stories";
export const CITY_STORIES_TITLE = "Истории города";
export const STORY_CATALOG_PAGE_SIZE = 12;
const READ_SIZE = 50;
const MAX_READ_PAGES = 100;

type Story = { id: string; slug: string; category: string; publishedAt?: string };
export function isCityStorySlug(slug: string): boolean { return Boolean(slug) && !isExploreCategorySlug(slug) && slug !== "photos"; }

type StoryRow = { id: string | number; slug: string };
type NativePage<T> = { docs: T[]; totalDocs: number; hasNextPage: boolean; page?: number | null };

/** A failed/partial native read is not an authoritative empty catalogue.
 * Read every native page before projecting readiness; no featured/category limit. */
export async function collectCompleteCityStories<T extends StoryRow, S extends Story>(
  read: (page: number, limit: number) => Promise<NativePage<T>>,
  project: (row: T) => S | null,
): Promise<S[]> {
  const identities = new Set<string>();
  const slugs = new Set<string>();
  const stories: S[] = [];
  let total: number | undefined;
  for (let page = 1; page <= MAX_READ_PAGES; page++) {
    const result = await read(page, READ_SIZE);
    if (!Array.isArray(result.docs) || result.docs.length > READ_SIZE ||
        !Number.isSafeInteger(result.totalDocs) || result.totalDocs < 0 ||
        typeof result.hasNextPage !== "boolean" ||
        (result.page != null && result.page !== page) ||
        (total != null && result.totalDocs !== total)) throw Error("Incomplete story catalogue");
    total = result.totalDocs;
    for (const row of result.docs) {
      const id = String(row.id);
      if (!id || identities.has(id)) throw Error("Duplicate story row");
      identities.add(id);
      // These routes are existing category/photo pages, not article detail pages.
      if (!isCityStorySlug(row.slug)) continue;
      const item = project(row);
      if (!item) continue;
      if (!item.slug || slugs.has(item.slug)) throw Error("Duplicate story URL");
      slugs.add(item.slug);
      stories.push(item);
    }
    const expectedMore = identities.size < total;
    if (identities.size > total || result.hasNextPage !== expectedMore ||
        (expectedMore && result.docs.length !== READ_SIZE)) throw Error("Incomplete story catalogue");
    if (!result.hasNextPage) {
      const timestamp = (story: S) => {
        const value = Date.parse(story.publishedAt ?? "");
        return Number.isFinite(value) ? value : 0;
      };
      return stories.sort((a, b) => timestamp(b) - timestamp(a) || a.slug.localeCompare(b.slug, "en"));
    }
  }
  throw Error("Story catalogue exceeds the complete read budget");
}

export function cityStoryCatalogHref(category: string | null = null, page = 1): string {
  const query = new URLSearchParams();
  if (category) query.set("category", category);
  if (page > 1) query.set("page", String(page));
  const suffix = query.toString();
  return suffix ? CITY_STORIES_PATH + "?" + suffix : CITY_STORIES_PATH;
}

export function cityStoryCatalogPage<S extends Story>(stories: readonly S[], rawCategory: unknown, rawPage: unknown) {
  const known = [...EXPLORE_CATEGORIES.map(c => c.slug), ...Object.keys(LEGACY_ARTICLE_CATEGORY_LABELS)];
  const present = new Set(stories.map(s => s.category));
  const category = typeof rawCategory === "string" && (known.includes(rawCategory) || present.has(rawCategory))
    ? rawCategory : null;
  const filtered = category ? stories.filter(s => s.category === category) : stories;
  const categories = [...new Set([...known, ...present])]
    .filter(c => present.has(c) || c === category)
    .map(c => ({ slug: c, label: exploreCategoryLabel(c) }));
  const pages = Math.max(1, Math.ceil(filtered.length / STORY_CATALOG_PAGE_SIZE));
  const parsed = typeof rawPage === "string" && /^[1-9]\d{0,8}$/u.test(rawPage) ? Number(rawPage) : 1;
  const page = Math.min(pages, parsed);
  const start = (page - 1) * STORY_CATALOG_PAGE_SIZE;
  return { category, categories, total: filtered.length, page, pages, items: filtered.slice(start, start + STORY_CATALOG_PAGE_SIZE) };
}
