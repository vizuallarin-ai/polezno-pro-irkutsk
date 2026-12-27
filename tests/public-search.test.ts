import test from "node:test";
import { searchExcerpt } from "../lib/search/catalog";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyticsPageUrl } from "../lib/analytics-events";
import { ALL_NAV_LINKS } from "../lib/navigation-constants";
import { buildTopNavigationEntries, MY_IRKUTSK_LINK } from "../lib/navigation-presentation";
import {
  buildCatalog,
  rankCatalog,
  readOptions,
  QUERY_LIMIT,
  type Row,
  type Source,
} from "../lib/search/catalog";

const ready = (id: number, slug: string, title: string, extra: Row = {}) => ({
  id,
  slug,
  title,
  status: "published",
  ...extra,
});
const feeds: Source[] = [
  { kind: "place", rows: [ready(5, "museum", "Мавританский замок")] },
  {
    kind: "article",
    rows: [
      ready(2, "museum-history", "История Мавританского замка", {
        _status: "published",
        relatedPlaces: [5, 777],
        relatedExcursion: 9,
      }),
      ready(77, "draft", "Закрытая статья", { _status: "draft" }),
    ],
  },
  {
    kind: "excursion",
    rows: [
      ready(9, "marksa", "Секреты Карла Маркса", {
        shortDescription: "Прогулка по Иркутску",
      }),
    ],
  },
  {
    kind: "photo",
    rows: [
      ready(8, "windows", "Резные окна", {
        description: "Снимок улицы",
        image: { id: 99, visibility: "public" },
        rightsType: "licensed",
        moderationStatus: "approved",
        permissionConfirmed: true,
        relatedArticles: [2],
        submittedByContact: "secret@example.invalid",
      }),
    ],
  },
];
test("typed relation IDs resolve both ways and never reveal withheld targets or private photo fields", () => {
  const c = buildCatalog(feeds),
    a = c.find((x) => x.id === "article:2")!;
  assert.deepEqual(
    new Set(a.related),
    new Set(["place:5", "excursion:9", "photo:8"]),
  );
  assert.deepEqual(c.find((x) => x.id === "place:5")?.related, ["article:2"]);
  assert(!JSON.stringify(c).includes("secret@"));
  assert(!JSON.stringify(c).includes("777"));
  assert(!c.some((x) => x.href.includes("draft")));
});
test("photo publication requires visible media, approved moderation and confirmed known rights", () => {
  const p = feeds[3].rows[0];
  for (const patch of [
    { status: "draft" },
    { image: 99 },
    { image: { visibility: "private" } },
    { permissionConfirmed: false },
    { rightsType: "unknown" },
    { moderationStatus: "pending" },
  ]) {
    assert(
      !buildCatalog([{ kind: "photo", rows: [{ ...p, ...patch }] }]).some(
        (x) => x.kind === "photo",
      ),
    );
  }
});
test("unsafe slugs, expired events, demo and inactive inventory are omitted", () => {
  const catalog = buildCatalog([
    {
      kind: "route",
      rows: [
        ready(1, "//other.test", "Маршрут"),
        ready(2, "demo-route", "Маршрут"),
      ],
    },
    {
      kind: "event",
      rows: [
        ready(1, "past", "Событие", {
          isPast: false,
          endDate: "2000-01-01T10:00:00Z",
        }),
      ],
    },
    {
      kind: "guide",
      rows: [{ id: 1, isActive: false, name: "Гид", slug: "no" }],
    },
    {
      kind: "product",
      rows: [ready(1, "out", "Открытка", { stockStatus: "out_of_stock" })],
    },
    {
      kind: "ar_postcard",
      rows: [ready(3, "gone", "Открытка", { isDiscontinued: true })],
    },
    {
      kind: "maker",
      rows: [ready(3, "pending", "Мастер", { placementStatus: "pending" })],
    },
  ]);
  assert(catalog.every((x) => x.kind === "section"));
});
test("passport actions require a complete published set; a place linked to a passport never becomes a stamp point", () => {
  const pp = (id: number, key: string) => ({
    id,
    key,
    title: key === "child" ? "Детский паспорт" : "Паспорт путешественника",
    status: "published",
    places: [5],
  });
  assert(
    !buildCatalog([{ kind: "passport", rows: [pp(1, "project")] }]).some(
      (x) => x.kind === "passport",
    ),
  );
  const c = buildCatalog([
    feeds[0],
    {
      kind: "passport",
      rows: [pp(1, "project"), pp(2, "adult"), pp(3, "child")],
    },
  ]);
  assert.equal(
    rankCatalog(c, "где поставить печать")[0].href,
    "/passport#partners",
  );
  assert.equal(
    rankCatalog(c, "детский паспорт")[0].href,
    "/passport?version=child#versions",
  );
  assert(
    !c.find((e) => e.id === "passport:stamps")?.related.includes("place:5"),
  );
});
test("ranking tolerates inflections, case and ё, distinguishes type intent, type filter, and empty queries", () => {
  const c = buildCatalog(feeds);
  assert.equal(rankCatalog(c, "МАВРИТАНСКИЙ ЗАМОК")[0]?.kind, "place");
  assert.equal(rankCatalog(c, "фото резных окон")[0]?.kind, "photo");
  assert.equal(
    rankCatalog(c, "история мавританского замка")[0]?.kind,
    "article",
  );
  assert.equal(rankCatalog(c, "написать Алене")[0]?.href, "/contact");
  assert.deepEqual(rankCatalog(c, "неизвестно987"), []);
  assert.deepEqual(rankCatalog(c, "резные окна", "place"), []);
  assert(rankCatalog(c, "", "photo").every((x) => x.kind === "photo"));
});
test("bounded options ignore repeated params and unknown types, and page analytics has no q", () => {
  assert.equal(readOptions({ q: "я".repeat(900) }).query.length, QUERY_LIMIT);
  assert.deepEqual(
    readOptions({ q: ["a", "b"], page: "infinity", type: "constructor" }),
    { query: "", type: "", page: 1 },
  );
  assert.equal(
    analyticsPageUrl(
      "https://example.test/search?q=personal%40invalid.test&type=place",
    ),
    "https://example.test/search",
  );
});
test("actual visitor entry is GET plus accessible labels, no client tracking or hydration dependency", () => {
  const page = readFileSync("app/(search)/search/page.tsx", "utf8").replace(
    /\s+/gu,
    " ",
  );
  assert.match(page, /<form action="\/search" method="get" role="search"/);
  assert.match(page, /name="q"/);
  assert.match(page, /name="type"/);
  assert.match(page, /index:\s*false,\s*follow:\s*true/);
  assert(!page.includes('"use client"'));
  assert(!page.includes("trackAnalyticsEvent"));
  assert.match(
    readFileSync("components/layout/header.tsx", "utf8"),
    /href="\/search"[^>]+aria-label="Поиск по сайту"/,
  );
});

test("media-ID links use only the very same public asset and do not replace explicit place decisions", () => {
  const img = { id: 505, visibility: "public" };
  const fs: Source[] = [
    {
      kind: "place",
      rows: [
        ready(5, "museum", "Museum", { photos: [{ image: img }] }),
        ready(6, "other", "Other"),
      ],
    },
    {
      kind: "article",
      rows: [
        ready(2, "history", "History", {
          _status: "published",
          coverImage: img,
        }),
        ready(9, "elsewhere", "Elsewhere", {
          _status: "published",
          coverImage: img,
          relatedPlaces: [6],
        }),
      ],
    },
    {
      kind: "photo",
      rows: [
        ready(8, "museum-image", "Image", {
          image: img,
          rightsType: "licensed",
          moderationStatus: "approved",
          permissionConfirmed: true,
        }),
      ],
    },
  ];
  const c = buildCatalog(fs);
  const place = c.find((e) => e.id === "place:5")!;
  assert(place.related.includes("photo:8"));
  assert(place.related.includes("article:2"));
  assert(!place.related.includes("article:9"));
  assert(c.find((e) => e.id === "article:9")?.related.includes("photo:8"));
});

import {
  readinessMediaIds,
  publicMediaSignal,
  withPublicMedia,
} from "../lib/search/media";
import { isCmsDocPublicReady } from "../lib/content-readiness";
test("anonymous raw projection carries SEO and animation demo signals, excludes unreadable media, exposes no media metadata", () => {
  const entities = [
    "articles",
    "excursions",
    "routes",
    "photos",
    "events",
    "products",
    "makers",
    "ar-postcards",
  ];
  const loader = readFileSync("lib/search/load.ts", "utf8");
  for (const entity of entities) {
    const at = loader.indexOf('collection: "' + entity + '"');
    assert(at >= 0);
    assert(
      loader.slice(at, loader.indexOf("}),", at)).includes("...withSeo"),
      entity,
    );
  }
  assert.match(loader, /seo:\s*\{\s*image:\s*true/);
  const raw = ready(9, "real-museum", "City museum", {
    seo: { image: 41 },
    cover: 42,
  });
  assert.deepEqual(new Set(readinessMediaIds(raw)), new Set([41, 42]));
  const good = publicMediaSignal({
    id: 42,
    visibility: "public",
    alt: "A photograph",
    userEmail: "private@example.invalid",
  })!;
  assert(!("userEmail" in good));
  assert.equal(
    publicMediaSignal({ id: 41, visibility: "private", alt: "hidden" }),
    undefined,
  );
  assert.equal(withPublicMedia(raw, new Map([[42, good]])), undefined);
  assert.equal(
    withPublicMedia(
      { ...raw, seo: { image: "broken-id" } },
      new Map([[42, good]]),
    ),
    undefined,
  );
  const pass = (r: Row) =>
    buildCatalog([{ kind: "route", rows: [r] }]).some(
      (e) => e.id === "route:9",
    );
  for (const name of ["alt", "filename", "url"]) {
    const signal = publicMediaSignal({
      id: 41,
      visibility: "public",
      [name]: "demo-artifact",
      owner: "sensitive",
    })!;
    const projected = withPublicMedia(
      raw,
      new Map([
        [41, signal],
        [42, good],
      ]),
    )!;
    assert.equal(
      isCmsDocPublicReady("route", { ...raw, seo: { image: signal } }),
      false,
      name,
    );
    assert.equal(pass(projected), false, name);
  }
  const clean = withPublicMedia(
    raw,
    new Map([
      [41, { ...good, id: 41 }],
      [42, good],
    ]),
  )!;
  assert(pass(clean));
  assert(
    !JSON.stringify(buildCatalog([{ kind: "route", rows: [clean] }])).includes(
      "A photograph",
    ),
  );
  const ar = { ...raw, animationPosterImage: 48 };
  assert(readinessMediaIds(ar).includes(48));
  assert.equal(
    withPublicMedia(
      ar,
      new Map([
        [41, { ...good, id: 41 }],
        [42, good],
      ]),
    ),
    undefined,
  );
});

test("reader-facing excerpts end at a sentence or a whole word", () => {
  assert.equal(searchExcerpt("Набережная", 12), "Набережная");
  assert.equal(searchExcerpt("Старый город и набережная реки", 22), "Старый город и…");
  assert.equal(searchExcerpt("Старый город. Новый маршрут", 18), "Старый город.");
  assert.equal(searchExcerpt("Город\n  на Ангаре", 20), "Город на Ангаре");
});

test("public section discovery follows the approved navigation destinations without private inventory", () => {
  const catalog = buildCatalog([]);
  const findSection = (query: string) => rankCatalog(catalog, query, "section")[0];
  const links = buildTopNavigationEntries(ALL_NAV_LINKS).flatMap((entry) =>
    entry.kind === "link" ? [entry.link] : entry.group.sections.flatMap((section) => section.items),
  );
  for (const [query, navId] of [
    ["Достопримечательности", "places"],
    ["Истории города", "articles"],
    ["Мероприятия", "events"],
    ["Экскурсии с гидом", "guided-excursions"],
    ["Готовые маршруты", "self-guided-routes"],
    ["Байкал", "baikal"],
    ["Паспорт", "passport"],
    ["Фотоархив", "photos"],
    ["Иркутский мерч и сувениры", "souvenirs"],
    ["AR-открытки", "ar-postcards"],
  ] as const) {
    const expected = links.find((link) => link.id === navId);
    assert(expected, navId);
    assert.equal(findSection(query)?.href, expected.href, query);
  }
  assert.equal(findSection("Мой Иркутск")?.href, MY_IRKUTSK_LINK.href);
  assert.equal(findSection("Актуальное")?.href, "/updates");
  assert.equal(findSection("Новое на портале")?.href, "/updates");
  assert.equal(findSection("афиша")?.href, "/events");
  assert.equal(findSection("паспорт путешественника")?.href, "/passport");
  assert.equal(findSection("СМИ о нас")?.href, "/press");
  assert(catalog.every((entry) =>
    entry.kind === "section" &&
    entry.href.startsWith("/") &&
    !entry.href.startsWith("//") &&
    entry.related.length === 0 &&
    !entry.href.startsWith("/api/") &&
    !entry.href.startsWith("/admin") &&
    !entry.href.startsWith("/owner-control"),
  ));
  assert.equal(new Set(catalog.map((entry) => entry.href)).size, catalog.length);
});

test("passport section shell does not replace the published passport record or duplicate search destinations", () => {
  const catalog = buildCatalog([
    {
      kind: "passport",
      rows: [
        { id: 1, key: "project", title: "Паспорт путешественника", status: "published" },
        { id: 2, key: "adult", title: "Взрослый паспорт", status: "published" },
        { id: 3, key: "child", title: "Детский паспорт", status: "published" },
      ],
    },
  ]);
  assert.equal(rankCatalog(catalog, "паспорт путешественника", "section")[0]?.href, "/passport");
  const project = rankCatalog(catalog, "паспорт путешественника", "passport")[0];
  assert.equal(project?.id, "passport:1");
  assert(project.related.includes("passport:stamps"));
  const ranked = rankCatalog(catalog, "паспорт путешественника");
  assert.equal(ranked.filter((entry) => entry.href === "/passport").length, 1);
  assert.equal(rankCatalog(catalog, "", "").filter((entry) => entry.href === "/passport").length, 1);
});

test("public search uses explicit accessible action links with separate semantic headings", () => {
  const page = readFileSync("app/(search)/search/page.tsx", "utf8").replace(/\s+/gu, " ");
  assert.match(page, /<h3 className="sh-search-result-title mt-2"> \{formatRussianText\(e.title\)\} <\/h3>/);
  assert.match(page, /className="sh-button sh-button--primary sh-search-result-primary self-start sm:shrink-0" href=\{e.href\} aria-label=/);
  assert.match(page, /className="sh-button sh-button--secondary sh-search-related-link"/);
  assert.equal((page.match(/sh-search-recovery-link/g) ?? []).length, 2);
  assert(!page.includes('className="underline"'));
  const css = readFileSync("app/design-system/soft-heritage.css", "utf8");
  const block = css.slice(css.indexOf("/* Search: semantic result title"), css.indexOf("/* Search: semantic result title") + 1450);
  assert.match(block, /min-height: 44px/);
  assert.match(block, /text-decoration: none/);
  assert(!block.includes("text-decoration: underline"));
});
