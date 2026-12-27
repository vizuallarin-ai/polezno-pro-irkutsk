/** Public place directories, not the resident audience's short recommendation preview. */
export const PLACE_CATALOG_PAGE_SIZE = 12;
export function placeCatalogPage(count: number, rawPage: unknown) {
  const size = Math.max(0, Number.isSafeInteger(count) ? count : 0);
  const pages = Math.max(1, Math.ceil(size / PLACE_CATALOG_PAGE_SIZE));
  const parsed = typeof rawPage === "string" && /^[1-9]\d{0,8}$/u.test(rawPage) ? Number(rawPage) : 1;
  const page = Math.min(pages, parsed);
  const start = (page - 1) * PLACE_CATALOG_PAGE_SIZE;
  const end = Math.min(size, start + PLACE_CATALOG_PAGE_SIZE);
  return { page, pages, start, end };
}
export function placeCatalogHref(page: number) {
  return page <= 1 ? "/discover/guest#places" : `/discover/guest?placesPage=${page}#places`;
}

/** Dedicated native places index, independent from the legacy guest anchor. */
export function placeDirectoryHref(page: number) {
  return page <= 1 ? "/places" : `/places?placesPage=${page}`;
}
