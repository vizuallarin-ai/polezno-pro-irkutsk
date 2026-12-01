/**
 * Одноразовая типографическая нормализация пользовательского контента.
 * По умолчанию показывает план. Запись разрешена только в явно указанную
 * disposable-БД либо в production после проверки release identity и backup.
 * Лиды, пользователи и исторические версии намеренно исключены.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";
import { shouldNormalizeVersionDocument } from "../lib/typography/content-version-selection.mjs";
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
const snapshotArg = [...args].find((value) => value.startsWith("--snapshot-file="));
const snapshotPath = snapshotArg?.slice("--snapshot-file=".length);
const production = args.has("--production");
const expectedShaArg = [...args].find((value) => value.startsWith("--expected-sha="));
const expectedSha = expectedShaArg?.slice("--expected-sha=".length);
const backupIdArg = [...args].find((value) => value.startsWith("--backup-id="));
const backupId = backupIdArg?.slice("--backup-id=".length);
const apply = args.has("--apply");
const checkOnly = args.has("--check-only");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL отсутствует.");
const parsedUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedUrl.pathname.replace(/^\//, ""));
const loopbackHosts = new Set(["127.0.0.1", "localhost", "::1"]);
const disposableTarget = loopbackHosts.has(parsedUrl.hostname) &&
  /^polezno_editor_phase_(?:a|b1)_[a-z0-9_]+$/.test(databaseName);
if (!requestedDatabase || requestedDatabase !== databaseName) {
  throw new Error("Укажите --target-db с точным именем целевой базы.");
}
if (production) {
  if (!loopbackHosts.has(parsedUrl.hostname) || databaseName !== "polezno_production") {
    throw new Error("Production-нормализация разрешена только для локального подключения к polezno_production.");
  }
  if (!snapshotPath || !expectedSha || !backupId) {
    throw new Error("Production-нормализация требует --snapshot-file, --expected-sha и --backup-id.");
  }
  assertProductionTarget({
    root,
    expectedDatabase: "polezno_production",
    expectedHostname: "cv8301755.novalocal",
    expectedSha,
    backupId,
    databaseName,
  });
  const expectedSnapshot = path.join("/var/backups/polezno", `typography-normalization-${backupId}.json`);
  if (path.resolve(snapshotPath) !== expectedSnapshot) {
    throw new Error("Production snapshot must use the backup-scoped path.");
  }
} else if (!disposableTarget) {
  throw new Error("Без --production разрешена только loopback disposable-БД с именем polezno_editor_phase_a_* или polezno_editor_phase_b1_*.");
} else if (!snapshotPath) {
  throw new Error("Для dry-run/apply укажите --snapshot-file.");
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
  const beforeData = {};
  const fields = [];
  let replacements = 0;
  for (const [key, value] of Object.entries(document)) {
    if (!rootFields.has(key)) continue;
    const result = normalizeValue(value, key, "", schemaTextFields);
    if (result.replacements) {
      data[key] = result.value;
      beforeData[key] = value;
      fields.push(key);
      replacements += result.replacements;
    }
  }
  return { data, beforeData, fields, replacements };
}

function hash(value) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function snapshotRecord(change) {
  return {
    collection: change.collection,
    global: change.global,
    id: change.id,
    draft: change.draft,
    statuses: change.statuses,
    fields: change.fields,
    replacements: change.replacements,
    beforeHash: hash(change.beforeData),
    beforeData: change.beforeData,
    data: change.data,
  };
}

function readSnapshot(file) {
  const stat = fs.lstatSync(file);
  if (stat.isSymbolicLink() || !stat.isFile()) throw new Error("Snapshot must be a regular file, not a symlink.");
  if (production && (stat.mode & 0o077) !== 0) throw new Error("Production snapshot permissions must be owner-only.");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeSnapshot(file, snapshot) {
  const directory = path.dirname(file);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const handle = fs.openSync(file, "wx", 0o600);
  try {
    fs.writeFileSync(handle, `${JSON.stringify(snapshot, null, 2)}\n`);
    fs.fsyncSync(handle);
  } finally {
    fs.closeSync(handle);
  }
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
  const collectionConfigs = new Map(payload.config.collections.map((collection) => [collection.slug, collection]));
  const globalConfigs = new Map(payload.config.globals.map((global) => [global.slug, global]));
  const addChanged = (collection, global, document, draft, schema) => {
    const changed = collectChangedFields(document, schema.rootFields, schema.textNames);
    if (changed.replacements) changes.push({
      collection,
      global,
      id: collection ? document.id : global,
      ...changed,
      draft,
      statuses: { _status: document._status ?? null, status: document.status ?? null },
    });
  };

  for (const collection of expectedCollections) {
    const schema = schemas.get(collection);
    const collectionConfig = collectionConfigs.get(collection);
    const hasDrafts = Boolean(collectionConfig?.versions && typeof collectionConfig.versions === "object" && collectionConfig.versions.drafts);
    for (const draft of hasDrafts ? [false, true] : [false]) {
      let page = 1;
      while (true) {
        const result = await payload.find({ collection, page, limit: 100, depth: 0, draft, overrideAccess: true });
        for (const document of result.docs) {
          if (!shouldNormalizeVersionDocument(document, { hasDrafts, draft })) continue;
          addChanged(collection, undefined, document, draft, schema);
        }
        if (!result.hasNextPage) break;
        page += 1;
      }
    }
  }

  for (const slug of expectedGlobals) {
    const globalConfig = globalConfigs.get(slug);
    const schema = globalSchemas.get(slug);
    const hasDrafts = Boolean(globalConfig?.versions && typeof globalConfig.versions === "object" && globalConfig.versions.drafts);
    for (const draft of hasDrafts ? [false, true] : [false]) {
      const document = await payload.findGlobal({ slug, depth: 0, draft, overrideAccess: true });
      if (!shouldNormalizeVersionDocument(document, { hasDrafts, draft })) continue;
      addChanged(undefined, slug, document, draft, schema);
    }
  }

  const records = changes.map(snapshotRecord).sort((a, b) => `${a.collection || `global:${a.global}`}:${a.id}:${a.draft}`.localeCompare(`${b.collection || `global:${b.global}`}:${b.id}:${b.draft}`));
  const releaseIdentity = production ? expectedSha : null;
  const snapshot = {
    format: "irkportal-managed-typography-normalization-v1",
    target: { database: databaseName, releaseSha: releaseIdentity, backupId: production ? backupId : null },
    createdAt: new Date().toISOString(),
    records,
  };

  const bySource = new Map();
  for (const change of changes) {
    const label = change.collection || `global:${change.global}`;
    const total = bySource.get(label) || { records: 0, replacements: 0 };
    total.records += 1;
    total.replacements += change.replacements;
    bySource.set(label, total);
  }
  console.log(JSON.stringify({
    mode: apply ? "apply" : checkOnly ? "check-only" : "dry-run",
    database: databaseName,
    targetMode: production ? "production" : "disposable",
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
    const savedSnapshot = readSnapshot(snapshotPath);
    if (savedSnapshot.format !== snapshot.format || JSON.stringify(savedSnapshot.target) !== JSON.stringify(snapshot.target) || JSON.stringify(savedSnapshot.records) !== JSON.stringify(records)) {
      throw new Error("Current CMS values or versions differ from the protected dry-run snapshot; no changes were applied.");
    }
    for (const change of changes) {
      const current = change.collection
        ? await payload.findByID({ collection: change.collection, id: change.id, depth: 0, draft: change.draft, overrideAccess: true })
        : await payload.findGlobal({ slug: change.global, depth: 0, draft: change.draft, overrideAccess: true });
      const currentFields = collectChangedFields(current, change.collection ? schemas.get(change.collection).rootFields : globalSchemas.get(change.global).rootFields, change.collection ? schemas.get(change.collection).textNames : globalSchemas.get(change.global).textNames);
      if (!currentFields.replacements || hash(currentFields.beforeData) !== hash(change.beforeData) || current._status !== (change.statuses._status ?? undefined) || current.status !== (change.statuses.status ?? undefined)) {
        throw new Error(`Record changed after the snapshot; normalization stopped at ${change.collection || `global:${change.global}`} ${change.id}.`);
      }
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
          draft: change.draft,
          overrideAccess: true,
        });
      }
      const saved = change.collection
        ? await payload.findByID({ collection: change.collection, id: change.id, depth: 0, draft: change.draft, overrideAccess: true })
        : await payload.findGlobal({ slug: change.global, depth: 0, draft: change.draft, overrideAccess: true });
      const savedFields = change.collection ? schemas.get(change.collection) : globalSchemas.get(change.global);
      const remainingFields = collectChangedFields(saved, savedFields.rootFields, savedFields.textNames);
      const savedValues = Object.fromEntries(change.fields.map((field) => [field, saved[field]]));
      if (remainingFields.replacements || hash(savedValues) !== hash(change.data) || saved._status !== (change.statuses._status ?? undefined) || saved.status !== (change.statuses.status ?? undefined)) {
        throw new Error(`Post-update verification failed for ${change.collection || `global:${change.global}`} ${change.id}.`);
      }
    }
    const remaining = changes.length;
    if (remaining > 0) {
      console.log(`Применено адресных изменений: ${remaining}. Исторические версии не перезаписывались.`);
    }
    if (production) {
      console.log("Production snapshot retained for addressable recovery; publication states were not requested to change.");
    }
    console.log("Повторный --check-only обязателен для подтверждения нулевого остатка.");
  } else if (checkOnly) {
    console.log("Проверка завершена без записи. Снимок CMS не изменялся.");
  } else {
    if (fs.existsSync(snapshotPath)) throw new Error("Snapshot file already exists; choose a fresh path instead of overwriting it.");
    writeSnapshot(snapshotPath, snapshot);
    console.log("Изменений не выполнялось. Для применения требуется явный флаг --apply.");
  }
} finally {
  await payload.destroy();
}
process.exit(process.exitCode ?? 0);
