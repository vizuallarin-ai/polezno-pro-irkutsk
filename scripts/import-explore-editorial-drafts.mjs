import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import os from "node:os";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";
import { comparableNodes, contentSha256, markdownToLexical } from "./lib/editorial-content-checksum.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);
const { default: config } = await import("../payload.config.ts");

const targetArg = process.argv.find((arg) => arg.startsWith("--target-db="));
const requestedTarget = targetArg?.slice("--target-db=".length);
const apply = process.argv.includes("--apply");
const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  if (process.argv[index].startsWith("--")) args.set(process.argv[index], process.argv[index + 1] && !process.argv[index + 1].startsWith("--") ? process.argv[++index] : true);
}
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");

const parsedDatabaseUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedDatabaseUrl.pathname.replace(/^\//, ""));
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
if (!requestedTarget || requestedTarget !== databaseName) {
  throw new Error("Pass --target-db=<exact database name> to confirm target.");
}
const localTarget = localHosts.has(parsedDatabaseUrl.hostname) && /^polezno_editor_[a-z0-9_]+$/i.test(databaseName);
const productionTarget = databaseName === "polezno_production" && args.has("--allow-production");
if (productionTarget) {
  assertProductionTarget({
    root,
    expectedDatabase: requestedTarget,
    expectedHostname: args.get("--expected-hostname"),
    expectedSha: args.get("--expected-sha"),
    backupId: args.get("--backup-id"),
    databaseName,
  });
  if (process.env.NODE_ENV !== "production" || os.hostname() !== "cv8301755.novalocal") {
    throw new Error("Production release environment guard failed.");
  }
}
if (!localTarget && !productionTarget) {
  throw new Error("Refusing target: use a named local disposable database or all explicit production release guards.");
}
if (databaseName === "polezno_production" && !args.has("--allow-production")) {
  throw new Error("Production target requires explicit --allow-production.");
}
const manifestPath = path.join(root, "docs/owner-content/explore-editorial-release-01/manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (manifest.status !== "local_drafts_owner_review_required") {
  throw new Error("Editorial package status is not eligible for local draft import.");
}
const allowedSlugs = new Set([
  "ulitsa-karla-marksa-istoriya",
  "derevyannyi-irkutsk-nalichniki",
  "mauritanskii-zamok-irkutsk-muzei",
]);
if (manifest.articles.length !== allowedSlugs.size || manifest.articles.some((article) => !allowedSlugs.has(article.slug))) {
  throw new Error("Editorial package must contain exactly the three release-approved article slugs.");
}

const payload = await getPayload({ config });
const plans = [];
for (const article of manifest.articles) {
  const filePath = path.resolve(path.dirname(manifestPath), article.file);
  if (!filePath.startsWith(path.dirname(manifestPath))) throw new Error(`Invalid article path for ${article.slug}.`);
  const markdown = fs.readFileSync(filePath, "utf8");
  const existing = await payload.find({
    collection: "articles",
    where: { slug: { equals: article.slug } },
    limit: 2,
    depth: 0,
    draft: true,
    overrideAccess: true,
  });
  if (existing.docs.length > 1) throw new Error(`Duplicate slug found: ${article.slug}`);
  const existingDoc = existing.docs[0];
  const sourceMarker = `Редакционный материал. Фактчекинг: ${article.sourceIds.join(", ")}. См. docs/owner-content/explore-editorial-release-01/manifest.json.`;
  const expectedLegacyBody = markdownToLexical(markdown.split(/^## Читать дальше\s*$/m)[0]);
  const existingContentSha256 = contentSha256(
    comparableNodes(existingDoc?.content?.root?.children ?? []),
  );
  const existingCoverMediaOwnerId =
    existingDoc?.coverImage && typeof existingDoc.coverImage === "object"
      ? existingDoc.coverImage.ownerMediaId ?? null
      : null;
  const wasUneditedGeneratedDraft = Boolean(
    existingDoc && existingDoc.status === "draft" &&
    existingDoc.title === article.title && existingDoc.excerpt === article.excerpt &&
    existingDoc.source === sourceMarker &&
    existingDoc.seo?.title === article.seo.title &&
    existingDoc.seo?.description === article.seo.description &&
      JSON.stringify(comparableNodes(existingDoc.content?.root?.children)) ===
      JSON.stringify(comparableNodes(expectedLegacyBody.root.children))
  );
  const isUnchangedDraftForCoverAttachment = Boolean(
    existingDoc && existingDoc.status === "draft" && existingDoc._status === "draft" &&
    existingDoc.title === article.title && existingDoc.excerpt === article.excerpt &&
    existingDoc.category === article.category && existingDoc.materialType === article.materialType &&
    existingDoc.source === sourceMarker &&
    (existingDoc.coverUrl ?? null) === (article.cover?.expectedPreviousUrl ?? null) &&
    existingCoverMediaOwnerId === (article.cover?.expectedPreviousMediaOwnerId ?? null) &&
    existingContentSha256 === article.cover?.expectedContentSha256 &&
    !existingDoc.coverImage &&
    existingDoc.seo?.title === article.seo.title &&
    existingDoc.seo?.description === article.seo.description
  );
  let matchingMediaId;
  if (article.cover?.ownerMediaId) {
    const media = await payload.find({
      collection: "media",
      where: { ownerMediaId: { equals: article.cover.ownerMediaId } },
      limit: 2,
      depth: 0,
      overrideAccess: true,
    });
    if (media.docs.length > 1) throw new Error(`Duplicate media owner ID: ${article.cover.ownerMediaId}`);
    matchingMediaId = media.docs[0]?.id;
  }
  const plan = {
    contentId: article.contentId,
    slug: article.slug,
    action: existingDoc
      ? wasUneditedGeneratedDraft
        ? "update_own_unchanged_draft_with_source_links"
        : isUnchangedDraftForCoverAttachment && matchingMediaId
          ? "attach_existing_media_to_unchanged_draft_cover_only"
          : "preserve_existing"
      : apply ? "create_draft" : "would_create_draft",
    existingStatus: existingDoc?.status ?? null,
    ...(article.cover?.ownerMediaId
      ? {
          coverAttachmentChecks: {
            draft: existingDoc?.status === "draft" && existingDoc?._status === "draft",
            contentMatches: existingContentSha256 === article.cover?.expectedContentSha256,
            expectedCoverIsEmpty: !existingDoc?.coverImage &&
              existingCoverMediaOwnerId === (article.cover?.expectedPreviousMediaOwnerId ?? null) &&
              (existingDoc?.coverUrl ?? null) === (article.cover?.expectedPreviousUrl ?? null),
            mediaFoundExactlyOnce: Boolean(matchingMediaId),
          },
        }
      : {}),
  };
  plans.push(plan);
  if (!apply) continue;
  if (
    existingDoc && !wasUneditedGeneratedDraft &&
    !(isUnchangedDraftForCoverAttachment && matchingMediaId)
  ) continue;

  if (existingDoc && wasUneditedGeneratedDraft) {
    await payload.update({
      collection: "articles",
      id: existingDoc.id,
      data: { content: markdownToLexical(markdown) },
      draft: true,
      overrideAccess: true,
    });
    continue;
  }
  if (existingDoc && isUnchangedDraftForCoverAttachment && matchingMediaId) {
    await payload.update({
      collection: "articles",
      id: existingDoc.id,
      data: { coverImage: matchingMediaId },
      draft: true,
      overrideAccess: true,
    });
    continue;
  }

  const data = {
    title: article.title,
    slug: article.slug,
    status: "draft",
    _status: "draft",
    materialType: article.materialType,
    category: article.category,
    tags: [{ tag: "редакционный выпуск 01" }],
    coverUrl: article.cover?.url || undefined,
    excerpt: article.excerpt,
    readTime: Math.max(1, Math.ceil(markdown.split(/\s+/).filter(Boolean).length / 180)),
    authorName: "Редакция проекта «Полезно про Иркутск»",
    source: sourceMarker,
    content: markdownToLexical(markdown),
    ...(article.seo ? { seo: article.seo } : {}),
    ...(article.ctaText ? { ctaText: article.ctaText } : {}),
  };

  if (matchingMediaId) data.coverImage = matchingMediaId;

  if (article.relatedExcursionSlug) {
    const excursion = await payload.find({
      collection: "excursions",
      where: { slug: { equals: article.relatedExcursionSlug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    if (excursion.docs[0]) data.relatedExcursion = excursion.docs[0].id;
  }

  await payload.create({ collection: "articles", data, draft: true, overrideAccess: true });
}

const count = await payload.count({ collection: "articles", overrideAccess: true });
const verification = [];
for (const article of manifest.articles) {
  const result = await payload.find({
    collection: "articles",
    where: { slug: { equals: article.slug } },
    limit: 1,
    depth: 2,
    draft: true,
    overrideAccess: true,
  });
  const doc = result.docs[0];
  const coverMediaOwnerId =
    doc?.coverImage && typeof doc.coverImage === "object"
      ? doc.coverImage.ownerMediaId
      : null;
  const coverMatches = !article.cover?.ownerMediaId ||
    coverMediaOwnerId === article.cover.ownerMediaId;
  const passed = Boolean(
    doc && doc.status === "draft" && doc._status === "draft" &&
    doc.title === article.title && doc.seo?.title === article.seo.title &&
    Array.isArray(doc.content?.root?.children) && doc.content.root.children.length > 0 &&
    coverMatches
  );
  verification.push({ slug: article.slug, exists: Boolean(doc), status: doc?.status ?? null, richTextNodes: doc?.content?.root?.children?.length ?? 0, coverMediaOwnerId, coverMatches, pass: passed });
  if (apply && !passed) throw new Error(`Draft readback verification failed for ${article.slug}.`);
}
console.log(JSON.stringify({
  mode: `${apply ? "apply" : "dry-run"}-${productionTarget ? "production" : "local-drafts"}`,
  target: { host: parsedDatabaseUrl.hostname, database: databaseName },
  package: manifest.version,
  plans,
  articleCountAfter: count.totalDocs,
  verification,
  publicationPerformed: false,
}, null, 2));
await payload.destroy();
process.exit(0);
