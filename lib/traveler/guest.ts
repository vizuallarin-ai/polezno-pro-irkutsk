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
export function parseCatalog(raw: unknown): CatalogItem[] {
  if (!Array.isArray(raw)) throw Error("catalog");
  return raw.map((r) => {
    if (
      !isRef(r) ||
      !("title" in r) ||
      !("slug" in r) ||
      typeof r.title !== "string" ||
      !r.title.trim() ||
      typeof r.slug !== "string" ||
      !r.slug ||
      /[/#?\\\u0000-\u001f]/.test(r.slug) ||
      r.slug === "." ||
      r.slug === ".."
    )
      throw Error("catalog");
    return { kind: r.kind, id: r.id, title: r.title, slug: r.slug };
  });
}
