import assert from "node:assert/strict";
import test from "node:test";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import {
  formatLexicalTypography,
  formatPublicTextFields,
  formatRussianText,
} from "@/lib/typography/russian";

test("formats Russian word groups without changing values", () => {
  assert.equal(
    formatRussianText("В Иркутске — 12 000 ₽; 3 - 5 человек, 90 минут. ул. Карла Маркса, А. Колчак."),
    "В\u00a0Иркутске - 12\u202f000\u00a0₽; 3–5\u00a0человек, 90\u00a0минут. ул.\u00a0Карла Маркса, А.\u00a0Колчак.",
  );
});

test("keeps common prepositions, conjunctions and enclitic particles attached", () => {
  assert.equal(
    formatRussianText("Истории через судьбы людей, прогулки для гостей и между домами: хочется ли увидеть город, посмотреть бы на фасад."),
    "Истории через судьбы людей, прогулки для гостей и между домами: хочется ли увидеть город, посмотреть бы на фасад.",
  );
});

test("keeps identifiers, URLs, email, and empty values unchanged", () => {
  for (const value of ["", "https://example.test/v-3", "owner_id_12", "name@example.test"]) {
    assert.equal(formatRussianText(value), value);
  }
});

test("is idempotent and preserves long words", () => {
  const once = formatRussianText("Путешественник в Иркутске и 2 часа");
  assert.equal(formatRussianText(once), once);
  assert.match(once, /Путешественник/);
});

test("formats prose around protected URLs and email without changing machine tokens", () => {
  const source = "Смотрите https://example.test/irkutsk-v-3, пишите hello@example.test и гуляйте по городу.";
  const formatted = formatRussianText(source);

  assert.equal(
    formatted,
    "Смотрите https://example.test/irkutsk-v-3, пишите hello@example.test и\u00a0гуляйте по\u00a0городу.",
  );
  assert.ok(formatted.includes("https://example.test/irkutsk-v-3"));
  assert.ok(formatted.includes("hello@example.test"));
});

test("keeps Russian dates, units, percentages, and project dash rule", () => {
  assert.equal(
    formatRussianText("14 декабря 2026 года, 25 м², 10 %, 30 км и 15 минут — в Иркутске."),
    "14\u00a0декабря 2026\u00a0года, 25\u00a0м², 10\u00a0%, 30\u00a0км и\u00a015\u00a0минут - в\u00a0Иркутске.",
  );
  assert.equal(formatRussianText("1917–1920"), "1917–1920");
  assert.equal(formatRussianText("3 — 5"), "3 - 5");
});

test("clones Lexical data and formats visible text but preserves links and code", () => {
  const source = {
    root: {
      type: "root",
      children: [
        { type: "paragraph", children: [{ type: "text", text: "В Иркутске" }] },
        { type: "link", fields: { url: "https://example.test/a-b" }, children: [{ type: "text", text: "ул. Карла Маркса" }] },
        { type: "code", children: [{ type: "text", text: "3 - 5" }] },
      ],
    },
  };
  const result = formatLexicalTypography(source as unknown as SerializedEditorState) as unknown as {
    root: {
      children: Array<{
        fields?: { url?: string };
        children: Array<{ text: string }>;
      }>;
    };
  };

  assert.notEqual(result, source);
  assert.equal(source.root.children[0].children[0].text, "В Иркутске");
  assert.equal(result.root.children[0].children[0].text, "В\u00a0Иркутске");
  assert.equal(result.root.children[1].fields?.url, "https://example.test/a-b");
  assert.equal(result.root.children[1].children[0].text, "ул.\u00a0Карла Маркса");
  assert.equal(result.root.children[2].children[0].text, "3 - 5");
});

test("joins service words across adjacent Lexical text nodes without flattening structure", () => {
  const source = {
    root: {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            { type: "text", text: "В " },
            { type: "text", text: "Иркутске", format: 1 },
            { type: "text", text: " и " },
            { type: "link", fields: { url: "/explore/history?from=home#center" }, children: [{ type: "text", text: "по" }] },
            { type: "text", text: " городу" },
          ],
        },
      ],
    },
  };
  const result = formatLexicalTypography(source as unknown as SerializedEditorState) as unknown as {
    root: { children: Array<{ children: Array<{ text?: string; fields?: { url?: string }; children?: Array<{ text?: string }> }> }> };
  };
  const children = result.root.children[0].children;

  assert.notEqual(result, source);
  assert.equal(children[0].text, "В\u00a0");
  assert.equal(children[1].text, "Иркутске");
  assert.equal(children[2].text, " и ");
  assert.equal(children[3].fields?.url, "/explore/history?from=home#center");
  assert.equal(children[3].children?.[0]?.text, "по");
  assert.equal(children[4].text, "\u00a0городу");
  assert.deepEqual(source.root.children[0].children[0], { type: "text", text: "В " });
});

test("keeps a particle and following preposition together across CMS inline nodes", () => {
  const source = {
    root: {
      type: "root",
      children: [{ type: "paragraph", children: [
        { type: "text", text: "Она думает " },
        { type: "text", text: "ли", format: 1 },
        { type: "text", text: " о городе" },
      ] }],
    },
  };
  const result = formatLexicalTypography(source as unknown as SerializedEditorState) as unknown as {
    root: { children: Array<{ children: Array<{ text?: string }> }> };
  };
  const nodes = result.root.children[0].children;
  assert.equal(nodes[0].text, "Она думает\u00a0");
  assert.equal(nodes[1].text, "ли");
  assert.equal(nodes[2].text, " о\u00a0городе");
});

test("does not join Russian service words across separate Lexical block nodes", () => {
  const source = {
    root: {
      type: "root",
      children: [
        { type: "paragraph", children: [{ type: "text", text: "к " }] },
        { type: "paragraph", children: [{ type: "text", text: "Иркутску" }] },
      ],
    },
  };

  const result = formatLexicalTypography(
    source as unknown as SerializedEditorState,
  ) as unknown as {
    root: { children: Array<{ children: Array<{ text: string }> }> };
  };

  assert.equal(result.root.children[0].children[0].text, "к ");
  assert.equal(result.root.children[1].children[0].text, "Иркутску");
});

test("does not join public text across separate Lexical blocks", () => {
  const source = {
    content: {
      root: {
        type: "root",
        children: [
          { type: "paragraph", children: [{ type: "text", text: "к " }] },
          { type: "paragraph", children: [{ type: "text", text: "Иркутску" }] },
        ],
      },
    },
  };

  const result = formatPublicTextFields(source) as typeof source;

  assert.equal(result.content.root.children[0].children[0].text, "к ");
  assert.equal(result.content.root.children[1].children[0].text, "Иркутску");
});

test("formats only allowlisted public copy fields and preserves IDs, URLs and stored source", () => {
  const source = {
    id: "route-12",
    slug: "v-irkutske",
    href: "/map/irkutsk?view=city#places",
    title: "В Иркутске — 30 км впечатлений",
    content: {
      root: {
        type: "root",
        children: [{ type: "paragraph", children: [{ type: "text", text: "О городе и его истории" }] }],
      },
    },
  };
  const result = formatPublicTextFields(source) as typeof source;

  assert.notEqual(result, source);
  assert.equal(result.title, "В\u00a0Иркутске - 30\u00a0км впечатлений");
  assert.equal(result.id, "route-12");
  assert.equal(result.slug, "v-irkutske");
  assert.equal(result.href, "/map/irkutsk?view=city#places");
  assert.equal(result.content.root.children[0].children[0].text, "О\u00a0городе и\u00a0его истории");
  assert.equal(source.title, "В Иркутске — 30 км впечатлений");
});
