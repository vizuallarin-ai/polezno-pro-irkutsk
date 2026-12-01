import assert from "node:assert/strict";
import test from "node:test";
import { normalizeLexicalCopy, normalizeManagedText } from "../lib/typography/managed-copy-normalization.mjs";

const emDash = String.fromCharCode(0x2014);
const enDash = String.fromCharCode(0x2013);

test("normalizes only the agreed punctuation and is idempotent", () => {
  const input = `Иркутск ${emDash} город. 1917${enDash}1920, 3${enDash}5.`;
  const once = normalizeManagedText(input);
  assert.equal(once.value, `Иркутск - город. 1917${enDash}1920, 3${enDash}5.`);
  assert.equal(once.replacements, 1);
  assert.deepEqual(normalizeManagedText(once.value), { value: once.value, replacements: 0 });
});

test("changes Lexical text only and retains node structure, links, media and formatting", () => {
  const source = {
    root: {
      type: "root",
      version: 1,
      children: [
        { type: "paragraph", format: "", children: [{ type: "text", text: `Текст ${emDash} далее`, format: 1, detail: 0, mode: "normal", style: "", version: 1 }] },
        { type: "link", fields: { url: "/explore/story", linkType: "custom" }, children: [{ type: "text", text: "Ссылка" }] },
        { type: "upload", fields: { caption: `Подпись ${emDash} снимка`, credit: "Автор", media: 42 } },
      ],
    },
  };
  const result = normalizeLexicalCopy(source);
  assert.equal(result.replacements, 2);
  assert.notEqual(result.value, source);
  assert.equal(source.root.children[0].children[0].text, `Текст ${emDash} далее`);
  assert.equal(result.value.root.children[0].children[0].format, 1);
  assert.equal(result.value.root.children[0].children[0].text, "Текст - далее");
  assert.equal(result.value.root.children[1].fields.url, "/explore/story");
  assert.equal(result.value.root.children[2].fields.media, 42);
  assert.equal(result.value.root.children[2].fields.caption, "Подпись - снимка");
  assert.equal(result.value.root.children[2].fields.credit, "Автор");
});
