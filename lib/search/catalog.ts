import { isReadyRouteDoc } from "@/lib/routes";
import {
  isCmsDocPublicReady,
  isDemoPublicMarker,
  type CommercialKind,
} from "@/lib/content-readiness";
import { hasCompletePublishedPassportSet } from "@/lib/sitemap-contract";
import { ALL_NAV_LINKS } from "@/lib/navigation-constants";
import { buildTopNavigationEntries, MY_IRKUTSK_LINK } from "@/lib/navigation-presentation";
import type { PassportPartner } from "@/components/passport/passport-experience";
import { partnerDetailHref, shortStampTitles } from "@/lib/passport-partner-presentation";
import { PARTNER_SEARCH_LIMIT } from "./partners";

export const kinds = {
  place: "Места",
  article: "Статьи",
  excursion: "Экскурсии",
  route: "Маршруты",
  photo: "Фотографии",
  passport: "Паспорт",
  partner: "Партнёр паспорта",
  event: "События",
  service: "Для компаний",
  guide: "Гиды",
  product: "Сувениры",
  maker: "Мастера",
  ar_postcard: "Открытки",
  section: "Разделы",
} as const;
export type Kind = keyof typeof kinds;
export type Row = Record<string, unknown>;
export type Entry = {
  id: string;
  kind: Kind;
  href: string;
  title: string;
  description: string;
  tags: string;
  related: string[];
};
export type Source = { kind: Exclude<Kind, "section" | "partner">; rows: Row[] };
export const QUERY_LIMIT = 96;
export const PAGE_SIZE = 12;
const plain = (v: unknown, limit = 280) =>
  typeof v === "string"
    ? v
        .replace(/[\u0000-\u001f\u007f]/gu, " ")
        .replace(/\s+/gu, " ")
        .trim()
        .slice(0, limit)
    : "";
/** Display copy may end at a sentence or a word, never in the middle of one. */
export function searchExcerpt(value: unknown, limit = 280): string {
  const clean = plain(value, limit + 1);
  if (clean.length <= limit) return clean;
  const slice = clean.slice(0, limit - 1);
  const lastSentence = [...slice.matchAll(/[.!?…](?=\s|$)/gu)].at(-1)?.index;
  if (lastSentence != null && lastSentence >= limit * 0.65)
    return slice.slice(0, lastSentence + 1);
  const boundary = slice.search(/\s+\S*$/u);
  return boundary <= 0 ? "…" : slice.slice(0, boundary).replace(/[,;:\s]+$/u, "") + "…";
}

const rec = (v: unknown): Row | undefined =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : undefined;
const idOf = (v: unknown): string => {
  const x = rec(v)?.id ?? v;
  return (typeof x === "number" && Number.isSafeInteger(x) && x > 0) ||
    (typeof x === "string" && /^[\w-]{1,100}$/u.test(x))
    ? String(x)
    : "";
};
const validSlug = (v: unknown): v is string =>
  typeof v === "string" && /^[\p{L}\p{N}][\p{L}\p{N}_-]{0,169}$/u.test(v);
const prefixes: Partial<Record<Kind, string>> = {
  place: "/places/",
  article: "/explore/",
  excursion: "/excursions/",
  route: "/map/",
  photo: "/explore/photos/",
  event: "/events/",
  product: "/souvenirs/",
  maker: "/souvenirs/makers/",
  ar_postcard: "/ar-postcards/",
  guide: "/about/guides#guide-",
  service: "/business#service-",
};
const rfields: [string, Kind][] = [
  ["relatedPlaces", "place"],
  ["relatedArticles", "article"],
  ["relatedArticle", "article"],
  ["relatedMaterial", "article"],
  ["relatedExcursion", "excursion"],
  ["relatedRoute", "route"],
  ["relatedRoutes", "route"],
  ["relatedPhoto", "photo"],
  ["relatedPhotos", "photo"],
  ["pairedPhoto", "photo"],
  ["relatedArPostcard", "ar_postcard"],
  ["relatedProduct", "product"],
  ["maker", "maker"],
  ["guide", "guide"],
  ["routes", "route"],
  ["places", "place"],
  ["articles", "article"],
];
const refs = (r: Row) =>
  rfields.flatMap(([field, kind]) =>
    (Array.isArray(r[field]) ? (r[field] as unknown[]) : [r[field]])
      .map(idOf)
      .filter(Boolean)
      .map((id) => kind + ":" + id),
  );
const sec = (id: string, href: string, title: string, tags: string): Entry => ({
  id: "section:" + id,
  kind: "section",
  href,
  title,
  tags,
  description: "",
  related: [],
});
// Static, public shell destinations only. Reuse the compact navigation's
// code-owned destination presentation so catalog migrations cannot leave
// stale search links to places or city stories. Never load visitor state here.
const compactSectionLinks = new Map(
  buildTopNavigationEntries(ALL_NAV_LINKS)
    .flatMap((entry) =>
      entry.kind === "link"
        ? [entry.link]
        : entry.group.sections.flatMap((section) => section.items),
    )
    .map((link) => [link.id, link] as const),
);
function compactSection(id: string, navId: string, tags: string): Entry[] {
  const link = compactSectionLinks.get(navId);
  return link && !link.external && link.href.startsWith("/") && !link.href.startsWith("//")
    ? [sec(id, link.href, link.label, tags)]
    : [];
}
export const sections = [
  sec("about", "/about", "О проекте", "об авторе Алёна Ямщикова"),
  sec("contact", "/contact", "Написать Алёне", "связаться контакты"),
  sec(
    "business",
    "/business",
    "Для бизнеса",
    "программы для компаний обучение персонала делегации",
  ),
  ...compactSection("guest", "guest", "турист гость программа для гостей Иркутска"),
  ...compactSection("local", "local", "для местных для жителей Иркутска"),
  sec("catalog", "/map", "Маршруты и экскурсии", "каталог прогулки"),
  sec("explore", "/explore", "Исследовать Иркутск", "истории статьи о городе"),
  ...compactSection("photos", "photos", "фото Иркутска фотоархив фотографии"),
  ...compactSection("passport", "passport", "паспорт путешественника"),
  ...compactSection("guided", "guided-excursions", "экскурсии прогулки гид Алёна"),
  ...compactSection("self-guided", "self-guided-routes", "самостоятельные маршруты прогулки"),
  ...compactSection("events", "events", "события афиша календарь расписание"),
  ...compactSection("places", "places", "места Иркутска что посмотреть"),
  ...compactSection("stories", "articles", "истории города история статьи"),
  ...compactSection("baikal", "baikal", "поездка на Байкал обсудить поездку"),
  ...compactSection("souvenirs", "souvenirs", "мерч сувениры подарки"),
  ...compactSection("ar-postcards", "ar-postcards", "открытки на память дополненная реальность"),
  sec("my", MY_IRKUTSK_LINK.href, MY_IRKUTSK_LINK.label, "сохранённое список сохранений"),
  sec("updates", "/updates", "Актуальное", "новое на портале новости публикации"),
  sec("guides", "/about/guides", "Гиды", "кто показывает Иркутск"),
  sec("press", "/press", "СМИ о нас", "пресса публикации о проекте"),
];
const tagsOf = (r: Row) =>
  [
    r.subtitle,
    r.street,
    r.place,
    r.district,
    r.address,
    r.authorName,
    r.venue,
    r.craftType,
    r.category,
    r.format,
    ...(Array.isArray(r.tags) ? r.tags.map((x) => rec(x)?.tag) : []),
  ]
    .map((x) => plain(x, 100))
    .filter(Boolean)
    .join(" ")
    .slice(0, 420);

// Edges are relation IDs, never guesses based on nearby coordinates, names or text.
export function buildCatalog(feeds: Source[], partners: readonly PassportPartner[] = []): Entry[] {
  const all: Entry[] = sections.map((e) => ({ ...e, related: [] }));
  // The target photo/cover must be the same permitted media record, not a similar title.
  const mediaGroups = new Map<
    string,
    {
      photo: string[];
      place: string[];
      article: string[];
      fallbackArticle: string[];
    }
  >();
  function tie(
    media: unknown,
    key: "photo" | "place" | "article" | "fallbackArticle",
    node: string,
  ) {
    const value = rec(media),
      mediaId = idOf(value?.id);
    if (!mediaId || value?.visibility !== "public") return;
    if (!mediaGroups.has(mediaId))
      mediaGroups.set(mediaId, {
        photo: [],
        place: [],
        article: [],
        fallbackArticle: [],
      });
    mediaGroups.get(mediaId)![key].push(node);
  }
  for (const { kind, rows } of feeds) {
    if (kind === "passport" && !hasCompletePublishedPassportSet(rows)) continue;
    for (const r of rows) {
      const id = idOf(r.id),
        title = plain(kind === "guide" ? r.name : r.title, 180);
      if (!id || !title || isDemoPublicMarker(title)) continue;
      let href = "",
        slug = r.slug;
      if (kind === "passport") {
        if (
          r.status !== "published" ||
          !["project", "adult", "child"].includes(String(r.key))
        )
          continue;
        href =
          r.key === "project"
            ? "/passport"
            : "/passport?version=" + r.key + "#versions";
      } else {
        if (kind === "service") slug = r.businessServiceId;
        if (!validSlug(slug) || isDemoPublicMarker(slug) || !prefixes[kind])
          continue;
        if (kind === "service") {
          if (r.status !== "published") continue;
        } else if (
          kind === "route"
            ? !isReadyRouteDoc(r)
            : kind !== "place" && !isCmsDocPublicReady(kind satisfies CommercialKind, r)
        )
          continue;
        if (kind === "article" && r._status !== "published") continue;
        if (
          kind === "photo" &&
          (r.moderationStatus !== "approved" ||
            r.permissionConfirmed !== true ||
            !plain(r.rightsType) ||
            r.rightsType === "unknown" ||
            rec(r.image)?.visibility !== "public")
        )
          continue;
        if (kind === "maker" && r.placementStatus !== "active") continue;
        if (kind === "guide" && r.isActive !== true) continue;
        if (kind === "product" && r.stockStatus === "out_of_stock") continue;
        if (kind === "ar_postcard" && r.isDiscontinued === true) continue;
        if (
          kind === "event" &&
          (r.isPast !== false ||
            (r.endDate && Date.parse(String(r.endDate)) < Date.now()))
        )
          continue;
        href = prefixes[kind] + encodeURIComponent(slug);
      }
      const descriptionSource = [r.excerpt, r.shortDescription, r.summary, r.description, r.bio]
        .find((value) => Boolean(plain(value)));
      if (isDemoPublicMarker(plain(descriptionSource))) continue;
      const description = searchExcerpt(descriptionSource);
      all.push({
        id: kind + ":" + id,
        kind,
        href,
        title,
        description,
        tags: tagsOf(r),
        related: refs(r),
      });
      const node = kind + ":" + id;
      if (kind === "place" && Array.isArray(r.photos))
        for (const f of r.photos) tie(rec(f)?.image, "place", node);
      if (kind === "photo") tie(r.image, "photo", node);
      if (kind === "article") {
        tie(r.coverImage, "article", node);
        if (!Array.isArray(r.relatedPlaces) || !r.relatedPlaces.length)
          tie(r.coverImage, "fallbackArticle", node);
      }
      // This links to the live status section, never to an invented stamp location.
      if (kind === "passport" && r.key === "project")
        all.push({
          id: "passport:stamps",
          kind,
          href: "/passport#partners",
          title: "Где поставить печать",
          description: "Правила и опубликованная информация о точках печати.",
          tags: "штамп отметка паспорта",
          related: [kind + ":" + id],
        });
    }
  }
  // Separate typed native DTO input: no raw Partner payload is accepted as a Source.
  if (feeds.some(feed => feed.kind === "passport" && hasCompletePublishedPassportSet(feed.rows))) {
    const published = partners.slice(0, PARTNER_SEARCH_LIMIT).filter(p => p.status === "published" && !p.demo);
    const counts = new Map<string, number>();
    for (const p of published) counts.set(p.id, (counts.get(p.id) || 0) + 1);
    for (const p of published) {
      const href = partnerDetailHref(p.id);
      const title = plain(p.name, 180);
      if (!href || !title || counts.get(p.id) !== 1 || isDemoPublicMarker(title) || isDemoPublicMarker(plain(p.description))) continue;
      const description = searchExcerpt(p.description || p.stampConditions);
      const tags = [
        ...shortStampTitles(p.stampConditions),
        "партнёр паспорт штамп печать",
        p.categoryName, p.address, p.stampLocation,
        p.stampConditions,
      ].map(value => plain(value, 120)).filter(Boolean).join(" ").slice(0, 420);
      all.push({ kind: "partner", id: "partner:" + p.id, href, title, description, tags, related: ["passport:stamps"] });
    }
  }
  const byId = new Map<string, Entry>(),
    used = new Set<string>(),
    sectionHrefs = new Set<string>();
  for (const e of all) {
    // A public shell (e.g. /passport) and its published native record
    // are independently discoverable by type. Preserve the native graph.
    const hrefs = e.kind === "section" ? sectionHrefs : used;
    if (!hrefs.has(e.href) && !byId.has(e.id)) {
      byId.set(e.id, e);
      hrefs.add(e.href);
    }
  }
  const graph = new Map<string, Set<string>>();
  const edge = (a: string, b: string) => {
    if (!graph.has(a)) graph.set(a, new Set());
    graph.get(a)!.add(b);
  };
  for (const a of byId.values())
    for (const b of a.related)
      if (a.id !== b && byId.has(b)) {
        edge(a.id, b);
        edge(b, a.id);
      }
  const mutual = (a: string, b: string) => {
    if (byId.has(a) && byId.has(b) && a !== b) {
      edge(a, b);
      edge(b, a);
    }
  };
  for (const g of mediaGroups.values()) {
    for (const ph of g.photo)
      for (const to of [...g.place, ...g.article]) mutual(ph, to);
    for (const pl of g.place)
      for (const article of g.fallbackArticle) mutual(pl, article);
  }
  const priority: Partial<Record<Kind, number>> = {
    place: 0,
    article: 1,
    photo: 2,
    route: 3,
    excursion: 4,
    passport: 6,
  };
  return [...byId.values()].map((e) => ({
    ...e,
    related: [...(graph.get(e.id) ?? [])].sort(
      (a, b) =>
        (priority[byId.get(a)!.kind] ?? 5) -
          (priority[byId.get(b)!.kind] ?? 5) || a.localeCompare(b),
    ),
  }));
}

export function readOptions(
  params: Record<string, string | string[] | undefined>,
) {
  const query = plain(params.q, QUERY_LIMIT),
    type =
      typeof params.type === "string" && Object.hasOwn(kinds, params.type)
        ? (params.type as Kind)
        : "";
  const page =
    typeof params.page === "string" && /^[1-9]\d{0,3}$/u.test(params.page)
      ? Number(params.page)
      : 1;
  return { query, type, page } as const;
}
const normalize = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/ё/gu, "е");
const stop = new Set([
  "и",
  "на",
  "из",
  "по",
  "о",
  "об",
  "в",
  "во",
  "у",
  "с",
  "к",
  "а",
  "за",
  "для",
]);
const words = (s: string) =>
  (normalize(s).match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !stop.has(w));
const endings = [
  "иями",
  "ями",
  "ами",
  "ого",
  "его",
  "ому",
  "ыми",
  "ими",
  "ый",
  "ий",
  "ой",
  "ая",
  "ую",
  "ом",
  "ам",
  "ах",
  "ов",
  "ые",
  "ие",
  "ых",
  "их",
  "ей",
  "у",
  "а",
  "е",
  "ы",
  "и",
];
const alternations: Record<string, string> = {
  окон: "окн",
  окно: "окн",
  замок: "замк",
};
function stem(w: string) {
  if (Object.hasOwn(alternations, w)) return alternations[w];
  const s = endings.find((e) => w.length - e.length >= 3 && w.endsWith(e));
  return s ? w.slice(0, -s.length) : w;
}
const intents: Record<string, Kind> = {
  фото: "photo",
  фотография: "photo",
  история: "article",
  статья: "article",
  экскурсия: "excursion",
  экскурсии: "excursion",
  место: "place",
  партнер: "partner",
  партнеры: "partner",
  печать: "partner",
  штамп: "partner",
};
export function rankCatalog(
  entries: Entry[],
  query: string,
  type: Kind | "" = "",
): Entry[] {
  const q = normalize(query.slice(0, QUERY_LIMIT)).trim(),
    tokens = words(q).slice(0, 8),
    intent =
      tokens.length > 1 && Object.hasOwn(intents, tokens[0])
        ? intents[tokens[0]]
        : undefined,
    lex = intent ? tokens.slice(1) : tokens;
  if (!lex.length && q) return [];
  const ranked = entries
    .filter((e) => !type || e.kind === type)
    .map((e) => {
      const f = [words(e.title), words(e.tags), words(e.description)],
        weights = [9, 5, 2];
      let score = 0;
      for (const w of lex) {
        const best = Math.max(
          ...f.map((xs, i) =>
            xs.includes(w)
              ? weights[i]
              : xs.some((x) => stem(x) === stem(w))
                ? weights[i] * 0.72
                : xs.some((x) => w.length >= 4 && x.includes(w))
                  ? weights[i] * 0.45
                  : 0,
          ),
        );
        if (!best) return { e, score: -1 };
        score += best;
      }
      if (q && normalize(e.title) === q) score += 18;
      if (lex.length && normalize(e.title).includes(lex.join(" "))) score += 11;
      if (intent) score += e.kind === intent ? 15 : -1;
      else if (lex.length)
        score +=
          e.kind === "place"
            ? 4
            : ["article", "excursion", "passport"].includes(e.kind)
              ? 2
              : 0;
      return { e, score };
    })
    .filter((x) => x.score >= 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.e.title.localeCompare(b.e.title, "ru") ||
        a.e.id.localeCompare(b.e.id),
    )
    .map((x) => x.e);
  // Keep the best-ranked representation of each destination in actual
  // result lists while retaining type-specific native entries.
  const seen = new Set<string>();
  return ranked.filter((e) => {
    if (seen.has(e.href)) return false;
    seen.add(e.href);
    return true;
  });
}
