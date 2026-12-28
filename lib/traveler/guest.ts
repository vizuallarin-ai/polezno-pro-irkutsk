/** Public CMS ids only. No account, viewed pages, timestamps or coordinates. */
export const GUEST_KEY = "irkportal:guest-saved:v1";
export const MAX_SAVED = 120;
export type Kind = "place" | "route";
export type Ref = { kind: Kind; id: string };
export type CatalogItem = Ref & { title: string; slug: string };
type BrowserStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export const sameRef = (a: Ref, b: Ref) => a.kind === b.kind && a.id === b.id;
export function isRef(input: unknown): input is Ref {
  if (!input || typeof input !== "object") return false;
  const r = input as Partial<Ref>;
  return (
    (r.kind === "place" || r.kind === "route") &&
    typeof r.id === "string" &&
    /^[1-9][0-9]{0,15}$/.test(r.id) &&
    Number.isSafeInteger(Number(r.id))
  );
}
export function readSaved(storage: BrowserStore): Ref[] {
  return parseSaved(storage.getItem(GUEST_KEY));
}
export function parseSaved(raw: string | null): Ref[] {
  if (raw === null) return [];
  if (raw.length > 20000) throw Error("unreadable");
  const parsed: unknown = JSON.parse(raw);
  if (
    !Array.isArray(parsed) ||
    parsed.length > MAX_SAVED ||
    !parsed.every(isRef)
  )
    throw Error("unreadable");
  const refs: Ref[] = [];
  for (const { kind, id } of parsed)
    if (!refs.some((x) => sameRef(x, { kind, id }))) refs.push({ kind, id });
  return refs;
}
export function saveRef(storage: BrowserStore, ref: Ref, add: boolean): Ref[] {
  if (!isRef(ref)) throw Error("invalid");
  const before = readSaved(storage);
  if (add && !before.some((x) => sameRef(x, ref)) && before.length >= MAX_SAVED)
    throw Error("full");
  const kept = add
    ? before.some((x) => sameRef(x, ref))
      ? before
      : [...before, { kind: ref.kind, id: ref.id }]
    : before.filter((x) => !sameRef(x, ref));
  if (kept.length) storage.setItem(GUEST_KEY, JSON.stringify(kept));
  else storage.removeItem(GUEST_KEY);
  return kept;
}
export function projectSaved(refs: Ref[], catalog: CatalogItem[]) {
  return refs.map((ref) => ({
    ref,
    item: catalog.find((x) => sameRef(x, ref)),
  }));
}
export const publicHref = (item: CatalogItem) =>
  (item.kind === "place" ? "/places/" : "/map/") +
  encodeURIComponent(item.slug);
/** Same public projection, but the app detail stays inside its own scope. */
export const travelerHref = (item: Pick<CatalogItem,"kind"|"slug">) =>
  (item.kind === "place" ? "/my/places/" : "/my/routes/") + encodeURIComponent(item.slug);
/** Exact complete v1 wire snapshot. A malformed/partial response is an
 * error, never a successful absence that could make saved items look removed. */
export const MAX_CATALOG_PER_KIND = 500;
export const MAX_CATALOG_ITEMS = MAX_CATALOG_PER_KIND * 2;
const WIRE_KEYS = new Set(["kind", "id", "title", "slug"]);
/** A complete native page is the prerequisite for resolving absence. */
export function assertCompleteCatalogPage(rowCount:number,total:unknown,hasNext:unknown,limit:number){
 if(hasNext!==false||typeof total!=="number"||!Number.isSafeInteger(total)||total!==rowCount||rowCount>limit)throw Error("incomplete directory");
}
/** Exactly the existing v1 slug contract, including legacy non-ASCII names. */
export function isCatalogSlug(value:unknown):value is string {
 return typeof value==="string"&&!!value.trim()&&!/[/#?\\\u0000-\u001f\u007f]/u.test(value)&&value!=="."&&value!=="..";
}
export function parseCatalog(raw: unknown): CatalogItem[] {
  if (!Array.isArray(raw) || raw.length > MAX_CATALOG_ITEMS) throw Error("catalog");
  const refs = new Set<string>(), hrefs = new Set<string>();
  const counts: Record<Kind, number> = { place: 0, route: 0 };
  return Array.from(raw, (r) => {
    if (
      !r || Array.isArray(r) || !isRef(r) ||
      Object.keys(r).length !== WIRE_KEYS.size ||
      !Object.keys(r).every(key => WIRE_KEYS.has(key)) ||
      ![...WIRE_KEYS].every(key => Object.hasOwn(r, key)) ||
      !("title" in r) || !("slug" in r) ||
      typeof r.title !== "string" || !r.title.trim() ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(r.title) ||
      !isCatalogSlug(r.slug)
    ) throw Error("catalog");
    const refKey = r.kind + ":" + r.id, hrefKey = r.kind + ":" + r.slug;
    if (refs.has(refKey) || hrefs.has(hrefKey) || ++counts[r.kind] > MAX_CATALOG_PER_KIND) throw Error("catalog");
    refs.add(refKey);hrefs.add(hrefKey);
    return { kind: r.kind, id: r.id, title: r.title, slug: r.slug };
  });
}
