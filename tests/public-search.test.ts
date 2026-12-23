import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyticsPageUrl } from "../lib/analytics-events";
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
  const page = readFileSync("app/(site)/search/page.tsx", "utf8").replace(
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
