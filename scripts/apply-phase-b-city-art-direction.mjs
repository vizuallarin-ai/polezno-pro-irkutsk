#!/usr/bin/env node
import os from "node:os";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";
import { buildCityMediaEditorialMetadata, isLegacyGeneratedCityMediaCaption, isLegacyGeneratedCityPhotoLicense } from "../lib/city-media-editorial-metadata.mjs";

const root = process.cwd();
nextEnv.loadEnvConfig(root);
const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i].startsWith("--")) args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
}
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const database = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
const targetHost = new URL(databaseUrl).hostname;
const rehearsal = args.has("--rehearsal");
if (rehearsal) {
  if (!/^polezno_editor_phase_b1_[a-z0-9_]+$/.test(database) || !["localhost", "127.0.0.1", "::1", "[::1]"].includes(targetHost) || database === "polezno_production") {
    throw new Error("Art direction rehearsal is restricted to a named loopback disposable database.");
  }
} else {
  if (!args.has("--allow-production") || !args.has("--owner-approved") || process.env.NODE_ENV !== "production" || os.hostname() !== "cv8301755.novalocal") {
    throw new Error("Production art direction requires the verified production runtime and explicit owner-approved flags.");
  }
  if (database !== "polezno_production" || database !== args.get("--expected-database")) throw new Error("Refusing art-direction target: production database identity mismatch.");
  assertProductionTarget({ root, expectedDatabase: database, expectedHostname: args.get("--expected-hostname"), expectedSha: args.get("--expected-sha"), backupId: args.get("--backup-id"), databaseName: database });
}

const apply = args.has("--apply");
const direction = (await import("../docs/owner-content/licensed-city-media/art-direction.json", { with: { type: "json" } })).default;
const manifest = (await import("../docs/owner-content/licensed-city-media/manifest.json", { with: { type: "json" } })).default;
if (direction.version !== 1 || direction.hero.photoId !== "commons-irkutsk-uritsky-street-2025" || direction.excursionCovers.length !== 9 || new Set(direction.excursionCovers.map((item) => item.slug)).size !== 9) {
  throw new Error("Approved art-direction manifest is invalid.");
}
const manifestedPhotoIds = new Set(manifest.photos.map((photo) => photo.id));
if ([direction.hero.photoId, ...direction.excursionCovers.map((item) => item.photoId)].some((photoId) => !manifestedPhotoIds.has(photoId))) {
  throw new Error("Art-direction mapping references a photo outside the approved source manifest.");
}
const { default: config } = await import("../payload.config.ts");
const payload = await getPayload({ config });
const conflicts = [];
const plan = [];
const findUnique = async (collection, where, label) => {
  const result = await payload.find({ collection, where, limit: 2, depth: 1, overrideAccess: true });
  if (result.docs.length > 1) throw new Error(`Ambiguous ${label}; refusing art-direction update.`);
  return result.docs[0] || null;
};
const ownerId = (relation) => typeof relation === "object" && relation ? relation.ownerMediaId ?? null : null;
try {
  const mediaByOwnerId = new Map();
  for (const photoId of new Set([direction.hero.photoId, ...direction.excursionCovers.map((item) => item.photoId)])) {
    const media = await findUnique("media", { ownerMediaId: { equals: photoId } }, `media ${photoId}`);
    if (!media) throw new Error(`Approved media ${photoId} is not imported.`);
    mediaByOwnerId.set(photoId, media);
  }

  const coverChanges = [];
  for (const assignment of direction.excursionCovers) {
    const excursion = await findUnique("excursions", { slug: { equals: assignment.slug } }, `excursion ${assignment.slug}`);
    if (!excursion) throw new Error(`Approved excursion ${assignment.slug} is missing.`);
    const currentId = ownerId(excursion.cover);
    const action = currentId === assignment.photoId ? "already-applied" : currentId === assignment.previousPhotoId ? "update" : "conflict-preserve";
    plan.push({ kind: "cover", slug: assignment.slug, expectedPrevious: assignment.previousPhotoId, target: assignment.photoId, action });
    if (action === "conflict-preserve") conflicts.push(`${assignment.slug}: cover changed since approved mapping`);
    if (action === "update") coverChanges.push({ id: excursion.id, mediaId: mediaByOwnerId.get(assignment.photoId).id });
  }

  const heroRecords = await payload.find({ collection: "photos", where: { isHomeHero: { equals: true } }, limit: 10, depth: 1, overrideAccess: true });
  const heroCandidates = heroRecords.docs.filter((photo) => photo.isHomeHero === true);
  const targetHero = await findUnique("photos", { slug: { equals: direction.hero.photoId } }, `hero photo ${direction.hero.photoId}`);
  const currentHero = heroCandidates.length === 1 ? heroCandidates[0] : null;
  const currentHeroOwnerId = ownerId(currentHero?.image);
  const heroAction = targetHero && currentHero && currentHeroOwnerId === direction.hero.photoId
    ? "already-applied"
    : heroCandidates.length === 1 && targetHero && currentHeroOwnerId === direction.hero.previousPhotoId
      ? "update"
      : "conflict-preserve";
  plan.push({ kind: "home-hero", expectedPrevious: direction.hero.previousPhotoId, target: direction.hero.photoId, action: heroAction });
  if (!targetHero) throw new Error(`Approved hero photo ${direction.hero.photoId} is missing.`);
  if (heroAction === "conflict-preserve") conflicts.push(`home hero: expected ${direction.hero.previousPhotoId} or ${direction.hero.photoId}, found ${currentHeroOwnerId || `${heroCandidates.length} hero records`}`);

  const metadataChanges = [];
  const generatedDescriptions = new Set([
    "Кадрирование и мягкая коррекция цвета; адаптация и сохранение в WebP.",
    "Здание книжного магазина и типографии П. И. Макушина и В. М. Посохина. Кадрирование, мягкая коррекция цвета и адаптация в WebP.",
  ]);
  for (const cityPhoto of manifest.photos) {
    const photoRecord = await findUnique("photos", { slug: { equals: cityPhoto.id } }, `photo record ${cityPhoto.id}`);
    const media = await findUnique("media", { ownerMediaId: { equals: cityPhoto.id } }, `media ${cityPhoto.id}`);
    if (media && isLegacyGeneratedCityMediaCaption(cityPhoto, media.caption, manifest.license)) {
      const { caption } = buildCityMediaEditorialMetadata(cityPhoto, cityPhoto.licenseText || manifest.license);
      metadataChanges.push({ kind: "media-caption", id: media.id, photoId: cityPhoto.id, value: caption });
      plan.push({ kind: "media-caption", photoId: cityPhoto.id, action: "replace-known-generated-caption" });
    } else if (media) plan.push({ kind: "media-caption", photoId: cityPhoto.id, action: "preserve-editorial-or-custom-caption" });
    if (!photoRecord) continue;
    const expectedLicense = buildCityMediaEditorialMetadata(cityPhoto, cityPhoto.licenseText || manifest.license).licenseText;
    const currentLicense = typeof photoRecord.licenseText === "string" ? photoRecord.licenseText : "";
    if (isLegacyGeneratedCityPhotoLicense(cityPhoto, currentLicense, manifest.license)) {
      metadataChanges.push({ kind: "photo-license", id: photoRecord.id, photoId: cityPhoto.id, value: expectedLicense });
      plan.push({ kind: "photo-license", photoId: cityPhoto.id, action: "remove-known-generated-processing-suffix" });
    } else plan.push({ kind: "photo-license", photoId: cityPhoto.id, action: currentLicense === expectedLicense ? "already-clean" : "preserve-custom-value" });
    const expectedDescription = cityPhoto.description || cityPhoto.title;
    if (generatedDescriptions.has(photoRecord.description)) {
      metadataChanges.push({ kind: "photo-description", id: photoRecord.id, photoId: cityPhoto.id, value: expectedDescription });
      plan.push({ kind: "photo-description", photoId: cityPhoto.id, action: "replace-known-generated-description" });
    } else plan.push({ kind: "photo-description", photoId: cityPhoto.id, action: photoRecord.description === expectedDescription ? "already-editorial" : "preserve-custom-value" });
  }

  if (conflicts.length) throw new Error(`Compare-and-swap found ${conflicts.length} conflict(s); no mappings were changed. ${conflicts.join("; ")}`);
  if (apply) {
    for (const change of coverChanges) await payload.update({ collection: "excursions", id: change.id, data: { cover: change.mediaId }, overrideAccess: true });
    if (heroAction === "update" && currentHero) {
      await payload.update({ collection: "photos", id: currentHero.id, data: { isHomeHero: false }, overrideAccess: true });
      await payload.update({ collection: "photos", id: targetHero.id, data: { isHomeHero: true }, overrideAccess: true });
    }
    for (const change of metadataChanges) {
      const collection = change.kind === "media-caption" ? "media" : "photos";
      const field = change.kind === "media-caption" ? "caption" : change.kind === "photo-license" ? "licenseText" : "description";
      await payload.update({ collection, id: change.id, data: { [field]: change.value }, overrideAccess: true });
    }
  }
  console.log(JSON.stringify({ mode: rehearsal ? "rehearsal" : apply ? "apply" : "dry-run", database, databaseHost: targetHost, machine: os.hostname(), targetSha: args.get("--expected-sha") || null, backupId: args.get("--backup-id") || null, plan, updatedCovers: apply ? coverChanges.length : 0, updatedHero: apply && heroAction === "update", cleanedKnownGeneratedMetadata: apply ? metadataChanges.length : 0 }, null, 2));
} finally {
  await payload.destroy();
}
process.exit(process.exitCode || 0);
