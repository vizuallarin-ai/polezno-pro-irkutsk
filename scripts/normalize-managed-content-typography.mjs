/**
 * Одноразовая типографическая нормализация пользовательского контента.
 * По умолчанию только показывает план. Запись разрешена только в локальную
 * disposable-БД проекта; лиды и пользователи намеренно исключены.
 */
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { normalizeManagedText } from "../lib/typography/managed-copy-normalization.mjs";

const root = process.cwd();
nextEnv.loadEnvConfig(root);

const expectedCollections = [
  "excursions",
  "business-services",
  "routes",
  "articles",
  "photos",
  "reviews",
  "events",
  "products",
  "makers",
  "ar-postcards",
  "guides",
  "media",
  "places",
  "partners",
  "passport-categories",
  "passport-pages",
];
const expectedGlobals = ["site-settings", "navigation"];
const textFields = new Set([
  "title", "name", "label", "summary", "description", "excerpt", "subtitle",
  "content", "body", "text", "caption", "credit", "alt", "imageAlt",
  "authorName", "authorRole", "authorShortText", "source", "sourceName",
  "photoCredit", "historicalPeriod", "street", "place", "district", "address",
  "meetingPoint", "meetingPointDetails", "shortDescription", "fullDescription",
  "instructions", "rules", "benefits", "benefitConditions", "stampConditions",
  "purchaseText", "question", "answer", "tag", "footerTagline", "projectName",
  "ctaText", "ctaLabel", "buttonLabel", "placeholder", "eyebrow", "quote",
  "valueText", "sectionTitle", "sectionDescription", "metaTitle", "metaDescription",
]);
const excludedFieldNames = new Set([
  "slug", "url", "sourceUrl", "videoUrl", "ctaLink", "canonicalUrl", "redirectUrl",
  "sourceReference", "status", "sourceType", "intent", "key", "id",
  "email", "phone", "token", "hash", "fileName", "mimeType",
]);
const args = new Set(process.argv.slice(2));
const targetArg = [...args].find((value) => value.startsWith("--target-db="));
const requestedDatabase = targetArg?.slice("--target-db=".length);
const apply = args.has("--apply");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL отсутствует.");
const parsedUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedUrl.pathname.replace(/^\//, ""));
const loopbackHosts = new Set(["127.0.0.1", "localhost", "::1"]);
const allowedTarget =
  loopbackHosts.has(parsedUrl.hostname) &&
  databaseName === "polezno_editor_phase_b1_browser";

if (!requestedDatabase || requestedDatabase !== databaseName || !allowedTarget) {
  throw new Error(
    "Разрешена только точная disposable-БД polezno_editor_phase_b1_browser на loopback; укажите --target-db с её именем.",
  );
}

function normalizeValue(value, key = "", parentType = "", schemaTextFields = textFields) {
  if (typeof value === "string") {
    if (!schemaTextFields.has(key) && !(key === "text" && parentType === "text")) {
      return { value, replacements: 0 };
    }
    return normalizeManagedText(value);
  }
  if (Array.isArray(value)) {
    let replacements = 0;
    const next = value.map((item) => {
      const result = normalizeValue(item, key, parentType, schemaTextFields);
      replacements += result.replacements;
      return result.value;
    });
    return { value: replacements ? next : value, replacements };
  }
  if (!value || typeof value !== "object") return { value, replacements: 0 };

  let replacements = 0;
  let changed = false;
  const next = { ...value };
  for (const [childKey, childValue] of Object.entries(value)) {
    const result = normalizeValue(childValue, childKey, value.type || "", schemaTextFields);
    if (result.replacements) {
      next[childKey] = result.value;
      replacements += result.replacements;
      changed = true;
    }
  }
  return { value: changed ? next : value, replacements };
}

function collectChangedFields(document, rootFields, schemaTextFields) {
  const data = {};
  const fields = [];
  let replacements = 0;
  for (const [key, value] of Object.entries(document)) {
    if (!rootFields.has(key)) continue;
    const result = normalizeValue(value, key, "", schemaTextFields);
    if (result.replacements) {
      data[key] = result.value;
      fields.push(key);
      replacements += result.replacements;
    }
  }
  return { data, fields, replacements };
}

const payload = await getPayload({ config: (await import("../payload.config.ts")).default });
function collectSchemaText(fields, rootFields, textNames, rootName = "") {
  for (const field of fields || []) {
    if (field.type === "tabs") {
      for (const tab of field.tabs || []) collectSchemaText(tab.fields, rootFields, textNames, rootName);
      continue;
    }
    if (!field || typeof field !== "object") continue;
    const name = typeof field.name === "string" ? field.name : "";
    const topLevel = rootName || name;
    if ((field.type === "text" || field.type === "textarea" || field.type === "richText") &&
        name && !excludedFieldNames.has(name)) {
      rootFields.add(topLevel);
      if (field.type === "text" || field.type === "textarea") textNames.add(name);
      else {
        textNames.add("caption");
        textNames.add("credit");
      }
    }
    if (Array.isArray(field.fields)) collectSchemaText(field.fields, rootFields, textNames, topLevel);
    if (Array.isArray(field.tabs)) {
      for (const tab of field.tabs) collectSchemaText(tab.fields, rootFields, textNames, topLevel);
    }
  }
}
const schemas = new Map();
for (const collection of payload.config.collections) {
  if (expectedCollections.includes(collection.slug)) {
    const rootFields = new Set();
    const textNames = new Set(textFields);
    collectSchemaText(collection.fields, rootFields, textNames);
    schemas.set(collection.slug, { rootFields, textNames });
  }
}
const globalSchemas = new Map();
for (const global of payload.config.globals) {
  if (expectedGlobals.includes(global.slug)) {
    const rootFields = new Set();
    const textNames = new Set(textFields);
    collectSchemaText(global.fields, rootFields, textNames);
    globalSchemas.set(global.slug, { rootFields, textNames });
  }
}
const changes = [];
try {
  for (const collection of expectedCollections) {
    let page = 1;
    while (true) {
      const result = await payload.find({
        collection,
        page,
        limit: 100,
        depth: 0,
        draft: true,
        overrideAccess: true,
      });
      const schema = schemas.get(collection);
      for (const document of result.docs) {
        const changed = collectChangedFields(document, schema.rootFields, schema.textNames);
        if (changed.replacements) changes.push({ collection, id: document.id, ...changed, draft: document._status !== "published" });
      }
      if (!result.hasNextPage) break;
      page += 1;
    }
  }

  for (const slug of expectedGlobals) {
    const document = await payload.findGlobal({ slug, depth: 0, overrideAccess: true });
    const schema = globalSchemas.get(slug);
    const changed = collectChangedFields(document, schema.rootFields, schema.textNames);
    if (changed.replacements) changes.push({ global: slug, id: slug, ...changed, draft: false });
  }

  const bySource = new Map();
  for (const change of changes) {
    const label = change.collection || `global:${change.global}`;
    const total = bySource.get(label) || { records: 0, replacements: 0 };
    total.records += 1;
    total.replacements += change.replacements;
    bySource.set(label, total);
  }
  console.log(JSON.stringify({
    mode: apply ? "apply" : "dry-run",
    database: databaseName,
    sources: Object.fromEntries(bySource),
    affectedRecords: changes.map(({ collection, global, id, fields, replacements }) => ({
      source: collection || `global:${global}`,
      id,
      fields,
      replacements,
    })),
    totalRecords: changes.length,
    totalReplacements: changes.reduce((total, change) => total + change.replacements, 0),
    excluded: ["users", "leads", "URLs, slugs, IDs, statuses, historical versions"],
  }, null, 2));

  if (apply) {
    for (const change of changes) {
      if (change.collection) {
        await payload.update({
          collection: change.collection,
          id: change.id,
          data: change.data,
          draft: change.draft,
          overrideAccess: true,
        });
      } else {
        await payload.updateGlobal({
          slug: change.global,
          data: change.data,
          overrideAccess: true,
        });
      }
    }
    console.log("Нормализация выполнена; версии статей/коллекций сохранены штатным Local API.");
  } else {
    console.log("Изменений не выполнялось. Для применения требуется явный флаг --apply.");
  }
} finally {
  await payload.destroy();
}
process.exit(process.exitCode ?? 0);
