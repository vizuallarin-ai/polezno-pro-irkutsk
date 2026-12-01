import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { comparableNodes, contentSha256, markdownToLexical } from "../scripts/lib/editorial-content-checksum.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "docs/owner-content/explore-editorial-release-01/manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const article = manifest.articles.find(({ slug }) => slug === "mauritanskii-zamok-irkutsk-muzei");
const markdown = fs.readFileSync(path.join(path.dirname(manifestPath), article.file), "utf8");

test("checksum обложки учитывает весь согласованный текст и ссылки статьи", () => {
  const content = markdownToLexical(markdown).root.children;
  assert.equal(content.length, 21);
  assert.equal(content.at(-4)?.children?.[0]?.text, "Читать дальше");
  assert.equal(content.at(-2)?.children?.[0]?.text, "Источник");
  assert.equal(contentSha256(comparableNodes(content)), article.cover.expectedContentSha256);
  const previousBody = markdownToLexical(markdown.split(/^## Читать дальше\s*$/m)[0]).root.children;
  assert.notEqual(contentSha256(comparableNodes(previousBody)), article.cover.expectedContentSha256);

  const payloadSerialized = structuredClone(content);
  payloadSerialized.forEach((node, index) => {
    node.id = `payload-${index}`;
    node.version = 7;
  });
  assert.equal(contentSha256(comparableNodes(payloadSerialized)), article.cover.expectedContentSha256);
});

test("изменение любого текста не проходит guard для добавления обложки", () => {
  const content = structuredClone(markdownToLexical(markdown).root.children);
  content[0].children[0].text += " Проверка редакторского изменения.";
  assert.notEqual(contentSha256(comparableNodes(content)), article.cover.expectedContentSha256);
});

test("изменение внутренней ссылки тоже блокирует прикрепление обложки", () => {
  const content = structuredClone(markdownToLexical(markdown).root.children);
  const link = content.flatMap((node) => node.children ?? []).find((node) => node.type === "link");
  assert.ok(link);
  link.fields.url = "/explore/another-story";
  assert.notEqual(contentSha256(comparableNodes(content)), article.cover.expectedContentSha256);
});
