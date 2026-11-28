#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";
import { buildCityMediaEditorialMetadata, isLegacyGeneratedCityMediaCaption } from "../lib/city-media-editorial-metadata.mjs";

const root = process.cwd();
nextEnv.loadEnvConfig(root);
const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) if (process.argv[i].startsWith("--")) args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
const apply = args.has("--apply");
const sourceDir = path.join(root, "docs/owner-content/licensed-city-media");
const manifest = JSON.parse(fs.readFileSync(path.join(sourceDir, "manifest.json"), "utf8"));
const photoIds = new Set(manifest.photos.map((item) => item.id));
if (manifest.photos.length < 9 || manifest.excursionCovers.length !== 9 || photoIds.size !== manifest.photos.length || new Set(manifest.excursionCovers.map((item) => item.slug)).size !== 9 || manifest.photos.filter((item) => item.homeHero).length !== 1 || manifest.excursionCovers.some((item) => !photoIds.has(item.photoId))) throw new Error("Approved city-media manifest shape is invalid.");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const target = new URL(databaseUrl);
const database = decodeURIComponent(target.pathname.slice(1));
const rehearsal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(target.hostname) && /^polezno_editor_phase_b1_[a-z0-9_]+$/.test(database) && args.has("--rehearsal");
const production = database === "polezno_production" && args.has("--allow-production");
if (database !== args.get("--expected-database") || (!rehearsal && !production)) throw new Error("Refusing target: use explicit disposable rehearsal or guarded production target.");
if (production) {
  if (!args.has("--owner-approved") || process.env.NODE_ENV !== "production" || os.hostname() !== "cv8301755.novalocal") throw new Error("Production media operation requires production runtime and --owner-approved.");
  if (apply && !args.has("--allow-production")) throw new Error("Production media apply requires explicit --allow-production.");
  assertProductionTarget({ root, expectedDatabase: database, expectedHostname: args.get("--expected-hostname"), expectedSha: args.get("--expected-sha"), backupId: args.get("--backup-id"), databaseName: database });
}
for (const photo of manifest.photos) {
  const file = path.join(sourceDir, photo.filename);
  if (!fs.existsSync(file) || crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex") !== photo.sha256) throw new Error(`Source checksum mismatch for ${photo.filename}.`);
  const licenseText = photo.licenseText || manifest.license;
  if (!photo.sourcePage || !photo.author || !licenseText || !photo.alt || (photo.rightsType && !["licensed", "public_domain"].includes(photo.rightsType))) throw new Error(`Attribution or rights metadata is incomplete for ${photo.id}.`);
}

const { default: config } = await import("../payload.config.ts");
const payload = await getPayload({ config });
const plan = [];
const mediaByOwnerId = new Map();
const conflicts = [];
const findUnique = async (collection, where, label) => {
  const result = await payload.find({ collection, where, limit: 2, depth: 1, overrideAccess: true });
  if (result.docs.length > 1) throw new Error(`Duplicate ${label}; refusing ambiguous import.`);
  return result.docs[0] || null;
};
try {
  for (const photo of manifest.photos) {
    const existing = await findUnique("media", { ownerMediaId: { equals: photo.id } }, `media ownerMediaId ${photo.id}`);
    const filenameCollision = await payload.find({ collection: "media", where: { filename: { equals: photo.filename } }, limit: 2, depth: 0, overrideAccess: true });
    if (filenameCollision.docs.some((doc) => doc.id !== existing?.id)) throw new Error(`Filename ${photo.filename} is already owned by another media record.`);
    const mediaPath = existing?.filename ? path.join(root, "public/media", existing.filename) : null;
    const fileOkay = Boolean(mediaPath && fs.existsSync(mediaPath));
    if (fileOkay && Number.isFinite(Number(existing.filesize)) && fs.statSync(mediaPath).size !== Number(existing.filesize)) throw new Error(`Stored size mismatch for ${photo.id}; refusing overwrite.`);
    const licenseText = photo.licenseText || manifest.license;
    // Keep visitor-facing captions editorial. Processing provenance stays in the
    // versioned manifest instead of being rendered as part of the photo credit.
    const { caption } = buildCityMediaEditorialMetadata(photo, licenseText);
    let mediaAction = existing ? (fileOkay ? "reuse" : "restore-missing-file") : "create";
    const legacyGeneratedCaption = Boolean(existing && isLegacyGeneratedCityMediaCaption(photo, existing.caption, manifest.license));
    const otherMetadataDiffers = existing && (existing.sourceReference !== photo.sourcePage || existing.alt !== photo.alt || existing.visibility !== "public");
    if (existing && legacyGeneratedCaption && !otherMetadataDiffers) {
      mediaAction = "clean-generated-caption";
    } else if (existing && (otherMetadataDiffers || existing.caption !== caption)) {
      conflicts.push(`${photo.id}: existing media metadata differs from the approved importer baseline`);
      mediaAction = "preserve-conflict";
    }
    plan.push({ kind: "media", id: photo.id, action: mediaAction });
    if (existing) mediaByOwnerId.set(photo.id, existing);
    else if (!apply) mediaByOwnerId.set(photo.id, { id: `planned:${photo.id}` });
    if (!apply || mediaAction === "preserve-conflict") continue;
    let media = existing;
    if (!media || !fileOkay) {
      const bytes = fs.readFileSync(path.join(sourceDir, photo.filename));
      const data = { ownerMediaId: photo.id, sourceReference: photo.sourcePage, alt: photo.alt, caption, visibility: "public" };
      media = media
        ? await payload.update({ collection: "media", id: media.id, data, file: { data: bytes, mimetype: "image/webp", name: photo.filename, size: bytes.length }, overrideAccess: true })
        : await payload.create({ collection: "media", data, file: { data: bytes, mimetype: "image/webp", name: photo.filename, size: bytes.length }, overrideAccess: true });
      mediaByOwnerId.set(photo.id, media);
    } else if (mediaAction === "clean-generated-caption") {
      media = await payload.update({ collection: "media", id: media.id, data: { ownerMediaId: photo.id, sourceReference: photo.sourcePage, alt: photo.alt, caption, visibility: "public" }, overrideAccess: true });
      mediaByOwnerId.set(photo.id, media);
    }
  }

  for (const photo of manifest.photos) {
    const media = mediaByOwnerId.get(photo.id);
    if (!media || conflicts.some((entry) => entry.startsWith(`${photo.id}:`))) continue;
    const licenseText = photo.licenseText || manifest.license;
    const existing = await findUnique("photos", { slug: { equals: photo.id } }, `photo slug ${photo.id}`);
    const values = {
      title: photo.title, slug: photo.id, description: photo.description || photo.title, image: media.id, imageAlt: photo.alt,
      category: photo.category, photoType: "modern", year: photo.year, place: photo.place,
      authorName: photo.author, sourceName: "Wikimedia Commons", sourceUrl: photo.sourcePage,
      rightsType: photo.rightsType || (photo.license === "Public domain" ? "public_domain" : "licensed"),
      licenseText: buildCityMediaEditorialMetadata(photo, licenseText).licenseText,
      permissionConfirmed: true, moderationStatus: "approved", status: "published", isHomeHero: Boolean(photo.homeHero),
    };
    if (!existing) {
      plan.push({ kind: "photo", id: photo.id, action: "create" });
      if (apply) await payload.create({ collection: "photos", data: values, overrideAccess: true });
    } else if (existing.image === media.id || (typeof existing.image === "object" && existing.image?.id === media.id)) {
      plan.push({ kind: "photo", id: photo.id, action: "reuse-preserve-owner-fields" });
    } else {
      conflicts.push(`${photo.id}: existing photo relation or owner-managed fields differ; preserving`);
      plan.push({ kind: "photo", id: photo.id, action: "preserve-conflict" });
    }
  }

  for (const assignment of manifest.excursionCovers) {
    const media = mediaByOwnerId.get(assignment.photoId);
    const excursion = await findUnique("excursions", { slug: { equals: assignment.slug } }, `excursion slug ${assignment.slug}`);
    if (!excursion || !media) throw new Error(`Approved cover target missing: ${assignment.slug} / ${assignment.photoId}.`);
    const current = excursion.cover;
    const currentOwnerId = typeof current === "object" && current ? current.ownerMediaId : null;
    const isOwnerPortrait = typeof currentOwnerId === "string" && /^owner-photo-(008|021|027|037|055|058|084|101|112)$/.test(currentOwnerId);
    const isEmpty = !current && !excursion.coverUrl;
    const action = isEmpty || isOwnerPortrait ? "assign" : (typeof current === "object" && current?.id === media.id ? "already-assigned" : "preserve-existing-cover");
    const mediaConflict = conflicts.some((entry) => entry.startsWith(`${assignment.photoId}:`));
    const safeAction = mediaConflict && action === "assign" ? "preserve-media-conflict" : action;
    plan.push({ kind: "cover", slug: assignment.slug, photoId: assignment.photoId, action: safeAction });
    if (apply && safeAction === "assign") await payload.update({ collection: "excursions", id: excursion.id, data: { cover: media.id, ...(excursion.coverUrl && isOwnerPortrait ? { coverUrl: "" } : {}) }, overrideAccess: true });
  }

  const hero = manifest.photos.find((photo) => photo.homeHero);
  const heroCandidates = await payload.find({ collection: "photos", where: { isHomeHero: { equals: true } }, limit: 50, depth: 1, overrideAccess: true });
  const heroState = heroCandidates.docs.map((doc) => ({ id: doc.id, slug: doc.slug, ownerMediaId: typeof doc.image === "object" && doc.image ? doc.image.ownerMediaId : null }));
  const safeHeroes = heroState.filter((item) => item.ownerMediaId && /^owner-photo-(008|021|027|037|055|058|084|101|112)$/.test(item.ownerMediaId));
  const conflictingHero = heroState.filter((item) => !safeHeroes.some((safe) => safe.id === item.id) && item.ownerMediaId !== hero.id);
  if (conflictingHero.length) conflicts.push("Existing non-owner city hero selection differs; preserved.");
  else if (apply) {
    for (const item of safeHeroes) await payload.update({ collection: "photos", id: item.id, data: { isHomeHero: false }, overrideAccess: true });
    const heroPhoto = await findUnique("photos", { slug: { equals: hero.id } }, `hero photo ${hero.id}`);
    if (heroPhoto && heroPhoto.isHomeHero !== true) await payload.update({ collection: "photos", id: heroPhoto.id, data: { isHomeHero: true }, overrideAccess: true });
  }
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", database, targetHost: os.hostname(), targetSha: args.get("--expected-sha") || null, backupId: args.get("--backup-id") || null, plan, conflicts }, null, 2));
  if (conflicts.length) process.exitCode = 2;
} finally { await payload.destroy(); }
process.exit(process.exitCode || 0);
