/** Нормализует только редактируемый пользовательский текст в исходниках и пакетах. */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { normalizeManagedText } from "../lib/typography/managed-copy-normalization.mjs";

const root = process.cwd();
const emDash = String.fromCharCode(0x2014);
const patterns = [emDash, "&mdash;", "&#8212;", "&#x2014;", "\\u2014"];
const textKeys = new Set([
  "title", "name", "label", "summary", "description", "excerpt", "subtitle", "content",
  "body", "text", "caption", "credit", "alt", "imageAlt", "authorName", "authorRole",
  "authorShortText", "source", "sourceName", "photoCredit", "historicalPeriod", "street",
  "place", "district", "address", "meetingPoint", "meetingPointDetails", "shortDescription",
  "fullDescription", "instructions", "rules", "benefits", "benefitConditions", "stampConditions",
  "purchaseText", "question", "answer", "tag", "footerTagline", "projectName", "ctaText",
  "ctaLabel", "buttonLabel", "placeholder", "eyebrow", "quote", "valueText", "sectionTitle",
  "sectionDescription", "metaTitle", "metaDescription", "heroTitle", "heroSubtitle", "heroAlt",
  "author", "sourceTitle", "licenseText", "photoNote", "editorialStatusLabel",
]);
const protectedKeys = new Set([
  "url", "href", "slug", "id", "key", "sourceUrl", "licenseUrl", "sourceReference",
  "ownerMediaId", "checksum", "sha256", "fileName", "routeId", "collection", "relationTo",
  "rawOwnerText",
]);
const copyDirectories = new Set(["app", "components", "payload"]);
const copyLibraryFiles = [
  "lib/admin/owner-launch-readiness.ts", "lib/brand-constants.ts", "lib/business-constants.ts",
  "lib/city-media-editorial-metadata.mjs", "lib/content-labels.ts", "lib/data/",
  "lib/email.ts", "lib/experiences.ts", "lib/explore-constants.ts", "lib/leads-business.ts",
  "lib/leads-constants.ts", "lib/photo-constants.ts", "lib/route-geometry/format.ts",
  "lib/seo/title.ts", "lib/site-settings.ts", "lib/visual-assets.ts",
];
const sourceRoots = ["app", "components", "lib", "payload"];
const sourceScripts = (await fs.promises.readdir(path.join(root, "scripts")))
  .filter((name) => /^(seed|import)-.*\.(?:mjs|ts|tsx)$/.test(name))
  .map((name) => path.join(root, "scripts", name));
const ownerFiles = [
  "docs/owner-content/pack.json",
  "docs/owner-content/OWNER_CONTENT_TEMPLATE.md",
  "docs/owner-content/phase-c-explore-draft-package.json",
  "docs/owner-content/passport-final-completion/content-package.json",
  "docs/owner-content/explore-editorial-release-01/manifest.json",
  "docs/owner-content/licensed-city-media/manifest.json",
  ...fs.readdirSync(path.join(root, "docs/owner-content/explore-editorial-release-01"))
    .filter((name) => name.endsWith(".md"))
    .map((name) => `docs/owner-content/explore-editorial-release-01/${name}`),
];
const sourceFiles = [];
async function walk(directory) {
  for (const entry of await fs.promises.readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(fullPath);
    else if (/\.(?:ts|tsx|js|jsx|mjs|css)$/.test(entry.name)) sourceFiles.push(fullPath);
  }
}
for (const directory of sourceRoots) await walk(path.join(root, directory));
sourceFiles.push(...sourceScripts, ...ownerFiles.map((file) => path.join(root, file)));

const counts = new Map();
const replacements = new Map();
const apply = process.argv.includes("--apply");
const check = process.argv.includes("--check");

function countForms(value) {
  return patterns.reduce((sum, pattern) => sum + value.split(pattern).length - 1, 0);
}

function replaceForms(value) {
  return normalizeManagedText(value).value
    .replace(/&mdash;|&#8212;|&#x0*2014;/gi, "-")
    .replace(/\\u0*2014/gi, "-");
}

function isCandidateCopy(file, node, decoded) {
  let current = node;
  while (current && !ts.isSourceFile(current)) {
    if (ts.isPropertyAssignment(current)) {
      const name = current.name;
      const key = ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : "";
      if (protectedKeys.has(key)) return false;
      if (textKeys.has(key)) return true;
      // Вложенные массивы редакционных материалов часто имеют доменные
      // ключи вроде sections/paragraphs. Их текст безопасно распознаётся по
      // кириллице; технические URL/slug/ID отсекаются выше и при add().
      return /\p{Script=Cyrillic}/u.test(decoded);
    }
    if (ts.isJsxAttribute(current)) {
      const key = current.name.getText();
      return !protectedKeys.has(key) && !["src", "action", "formAction", "className", "style"].includes(key);
    }
    if (ts.isImportDeclaration(current) || ts.isExportDeclaration(current)) return false;
    current = current.parent;
  }
  if (ts.isJsxText(node)) return true;
  if (sourceRoots.some((directory) => copyDirectories.has(directory) && file.includes(`${path.sep}${directory}${path.sep}`))) {
    return /\p{Script=Cyrillic}/u.test(decoded) || decoded.includes(emDash);
  }
  const relative = path.relative(root, file).replaceAll(path.sep, "/");
  if (copyLibraryFiles.some((candidate) => relative === candidate || relative.startsWith(candidate))) {
    return /\p{Script=Cyrillic}/u.test(decoded) || decoded.includes(emDash);
  }
  return false;
}

function collectSourceEdits(file, source) {
  const kind = file.endsWith(".tsx") || file.endsWith(".jsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const edits = [];
  function add(start, end, raw, decoded, parentNode = null) {
    if (!isCandidateCopy(file, parentNode || ast, decoded)) return;
    if (/^(?:https?:|mailto:|tel:|\/|#)/i.test(decoded.trim())) return;
    const count = countForms(decoded);
    if (!count) return;
    const next = replaceForms(raw);
    if (next !== raw) edits.push({ start, end, next, count });
  }
  function visit(node) {
    if (ts.isJsxText(node)) {
      const raw = node.getText(ast);
      add(node.getStart(ast), node.end, raw, raw, node);
    } else if (ts.isStringLiteralLike(node)) {
      const raw = node.getText(ast);
      add(node.getStart(ast), node.end, raw, node.text, node);
    } else if (ts.isTemplateExpression(node)) {
      const head = node.head;
      add(head.getStart(ast), head.end, head.getText(ast), head.text, node);
      for (const span of node.templateSpans) {
        const literal = span.literal;
        add(literal.getStart(ast), literal.end, literal.getText(ast), literal.text, node);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (file.endsWith(".css")) {
    const pattern = /content\s*:\s*(["'])(.*?)\1/gis;
    for (const match of source.matchAll(pattern)) {
      const raw = match[2];
      const next = replaceForms(raw);
      if (raw !== next) edits.push({ start: match.index + match[0].indexOf(raw), end: match.index + match[0].indexOf(raw) + raw.length, next, count: countForms(raw) });
    }
  }
  return edits.sort((a, b) => b.start - a.start);
}

function collectJsonEdits(file, source) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSON);
  const edits = [];
  function visit(node, parentKey = "") {
    if (ts.isPropertyAssignment(node)) {
      const key = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : "";
      if (!protectedKeys.has(key) && (textKeys.has(key) || (ts.isStringLiteral(node.initializer) && /\p{Script=Cyrillic}/u.test(node.initializer.text))) && ts.isStringLiteral(node.initializer)) {
        const literal = node.initializer;
        const raw = source.slice(literal.getStart(ast) + 1, literal.end - 1);
        const decoded = literal.text;
        const next = replaceForms(raw);
        if (countForms(decoded)) edits.push({ start: literal.getStart(ast) + 1, end: literal.end - 1, next, count: countForms(decoded) });
      }
      visit(node.initializer, key);
      return;
    }
    ts.forEachChild(node, (child) => visit(child, parentKey));
  }
  visit(ast);
  return edits.sort((a, b) => b.start - a.start);
}

for (const file of [...new Set(sourceFiles)]) {
  if (!fs.existsSync(file)) continue;
  const source = await fs.promises.readFile(file, "utf8");
  const isOwnerJson = file.endsWith(".json") && file.includes(`${path.sep}docs${path.sep}owner-content${path.sep}`);
  const isOwnerMarkdown = file.endsWith(".md") && file.includes(`${path.sep}docs${path.sep}owner-content${path.sep}`);
  const edits = isOwnerJson ? collectJsonEdits(file, source) : isOwnerMarkdown
    ? (countForms(source) ? [{ start: 0, end: source.length, next: replaceForms(source), count: countForms(source) }] : [])
    : collectSourceEdits(file, source);
  if (!edits.length) continue;
  let next = source;
  let total = 0;
  for (const edit of edits) {
    next = `${next.slice(0, edit.start)}${edit.next}${next.slice(edit.end)}`;
    total += edit.count;
  }
  counts.set(path.relative(root, file), total);
  replacements.set(file, next);
}

console.log(JSON.stringify({
  mode: check ? "check" : apply ? "apply" : "dry-run",
  files: Object.fromEntries(counts),
  fileCount: counts.size,
  replacementCount: [...counts.values()].reduce((sum, value) => sum + value, 0),
}, null, 2));

if (apply) {
  for (const [file, content] of replacements) await fs.promises.writeFile(file, content, "utf8");
  console.log("Пользовательские исходные строки нормализованы; технические комментарии, миграции и архивы не затронуты.");
}
if (check && replacements.size) process.exitCode = 1;
