import assert from "node:assert/strict";
import test from "node:test";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { formatLexicalTypography, formatRussianText } from "@/lib/typography/russian";

test("formats Russian word groups without changing values", () => {
  assert.equal(
    formatRussianText("В Иркутске — 12 000 ₽; 3 - 5 человек, 90 минут. ул. Карла Маркса, А. Колчак."),
    "В\u00a0Иркутске — 12\u202f000\u00a0₽; 3–5\u00a0человек, 90\u00a0минут. ул.\u00a0Карла Маркса, А.\u00a0Колчак.",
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
