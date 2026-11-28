#!/usr/bin/env node
import nextEnv from "@next/env";
import os from "node:os";
import { buildCityMediaEditorialMetadata, isLegacyGeneratedCityMediaCaption } from "../lib/city-media-editorial-metadata.mjs";

const root = process.cwd();
nextEnv.loadEnvConfig(root);
const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i].startsWith("--")) {
    args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
  }
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !args.has("--rehearsal")) throw new Error("This local-only patch requires --rehearsal and DATABASE_URL.");
const target = new URL(databaseUrl);
const database = decodeURIComponent(target.pathname.slice(1));
const expectedDatabase = args.get("--expected-database");
if (!expectedDatabase || database !== expectedDatabase || !/^polezno_editor_phase_b1_[a-z0-9_]+$/.test(database) || !["localhost", "127.0.0.1", "::1", "[::1]"].includes(target.hostname)) {
  throw new Error("Refusing art-direction target: expected a named loopback disposable database.");
}

const patch = (await import("../docs/owner-content/licensed-city-media/art-direction.json", { with: { type: "json" } })).default;
if (patch.target !== "local-disposable-preview" || patch.excursionCovers.length !== 9 || new Set(patch.excursionCovers.map((item) => item.slug)).size !== 9) {
  throw new Error("Art-direction patch schema is invalid.");
}

const { default: config } = await import("../payload.config.ts");
const { getPayload } = await import("payload");
const payload = await getPayload({ config });
const apply = args.has("--apply");
const conflicts = [];
const plan = [];
const findUnique = async (collection, where, label) => {
  const result = await payload.find({ collection, where, limit: 2, depth: 1, overrideAccess: true });
  if (result.docs.length > 1) throw new Error(`Ambiguous ${label}; refusing art-direction patch.`);
  return result.docs[0] || null;
};
const relationOwnerId = (relation) => typeof relation === "object" && relation ? relation.ownerMediaId ?? null : null;

try {
  const manifest = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("../docs/owner-content/licensed-city-media/manifest.json", import.meta.url), "utf8"));
  const photoIds = new Set(manifest.photos.map((photo) => photo.id));
  const mediaByOwnerId = new Map();
  for (const photoId of new Set([patch.hero.photoId, ...patch.excursionCovers.map((item) => item.photoId)])) {
    if (!photoIds.has(photoId)) throw new Error(`Target photo ${photoId} is missing from the approved manifest.`);
    const media = await findUnique("media", { ownerMediaId: { equals: photoId } }, `media ${photoId}`);
    if (!media) throw new Error(`Imported media ${photoId} is missing from the disposable DB.`);
    mediaByOwnerId.set(photoId, media);
  }

  const changes = [];
  for (const assignment of patch.excursionCovers) {
    const excursion = await findUnique("excursions", { slug: { equals: assignment.slug } }, `excursion ${assignment.slug}`);
    if (!excursion) throw new Error(`Excursion ${assignment.slug} is missing from the disposable DB.`);
    const currentPhotoId = relationOwnerId(excursion.cover);
    const action = currentPhotoId === assignment.photoId ? "already-applied" : currentPhotoId === assignment.previousPhotoId ? "update" : "conflict";
    plan.push({ kind: "cover", slug: assignment.slug, previousPhotoId: assignment.previousPhotoId, photoId: assignment.photoId, action });
    if (action === "conflict") conflicts.push(`${assignment.slug}: expected ${assignment.previousPhotoId} or ${assignment.photoId}; found ${currentPhotoId || "no cover"}`);
    if (action === "update") changes.push(() => payload.update({ collection: "excursions", id: excursion.id, data: { cover: mediaByOwnerId.get(assignment.photoId).id }, overrideAccess: true }));
  }

  for (const photo of manifest.photos) {
    const media = await findUnique("media", { ownerMediaId: { equals: photo.id } }, `media ${photo.id}`);
    if (media && isLegacyGeneratedCityMediaCaption(photo, media.caption, manifest.license)) {
      const caption = buildCityMediaEditorialMetadata(photo, photo.licenseText || manifest.license).caption;
      plan.push({ kind: "media-caption", photoId: photo.id, action: "remove-generated-processing-caption" });
      changes.push(() => payload.update({ collection: "media", id: media.id, data: { caption }, overrideAccess: true }));
    } else if (media) {
      plan.push({ kind: "media-caption", photoId: photo.id, action: "already-editorial-or-preserve-custom-value" });
    }
    const record = await findUnique("photos", { slug: { equals: photo.id } }, `photo metadata ${photo.id}`);
    if (!record) continue;
    const expectedDescription = photo.description || photo.title;
    const generatedDescriptions = new Set(["Кадрирование и мягкая коррекция цвета; адаптация и сохранение в WebP.", "Здание книжного магазина и типографии П. И. Макушина и В. М. Посохина. Кадрирование, мягкая коррекция цвета и адаптация в WebP."]);
    if (generatedDescriptions.has(record.description)) {
      plan.push({ kind: "photo-description", photoId: photo.id, action: "replace-generated-processing-caption" });
      changes.push(() => payload.update({ collection: "photos", id: record.id, data: { description: expectedDescription }, overrideAccess: true }));
    } else if (record.description !== expectedDescription) {
      plan.push({ kind: "photo-description", photoId: photo.id, action: "preserve-custom-value" });
    } else {
      plan.push({ kind: "photo-description", photoId: photo.id, action: "already-editorial" });
    }
    const expectedLicense = buildCityMediaEditorialMetadata(photo, photo.licenseText || manifest.license).licenseText;
    const legacyLicense = `${expectedLicense} · оптимизировано для сайта (ресайз, WebP)`;
    const currentLicense = typeof record.licenseText === "string" ? record.licenseText : "";
    const action = currentLicense === legacyLicense ? "remove-technical-caption" : currentLicense === expectedLicense ? "already-clean" : "preserve-custom-value";
    plan.push({ kind: "photo-license-text", photoId: photo.id, action });
    if (action === "remove-technical-caption") changes.push(() => payload.update({ collection: "photos", id: record.id, data: { licenseText: expectedLicense }, overrideAccess: true }));
  }
  const heroPhotos = await payload.find({ collection: "photos", where: { isHomeHero: { equals: true } }, limit: 10, depth: 1, overrideAccess: true });
  const targetHero = await findUnique("photos", { slug: { equals: patch.hero.photoId } }, `hero photo ${patch.hero.photoId}`);
  if (!targetHero) throw new Error(`Target hero photo ${patch.hero.photoId} is missing.`);
  const currentHero = heroPhotos.docs.find((photo) => photo.isHomeHero === true);
  const currentHeroOwnerId = relationOwnerId(currentHero?.image);
  const heroAction = currentHeroOwnerId === patch.hero.photoId ? "already-applied" : currentHeroOwnerId === patch.hero.previousPhotoId ? "update" : "conflict";
  plan.push({ kind: "home-hero", previousPhotoId: patch.hero.previousPhotoId, photoId: patch.hero.photoId, action: heroAction });
  if (heroAction === "conflict") conflicts.push(`home hero: expected ${patch.hero.previousPhotoId} or ${patch.hero.photoId}; found ${currentHeroOwnerId || "none"}`);
  if (heroAction === "update") {
    changes.push(async () => {
      await payload.update({ collection: "photos", id: currentHero.id, data: { isHomeHero: false }, overrideAccess: true });
      await payload.update({ collection: "photos", id: targetHero.id, data: { isHomeHero: true }, overrideAccess: true });
    });
  }

  if (conflicts.length) throw new Error(`Compare-and-swap refused ${conflicts.length} change(s): ${conflicts.join("; ")}`);
  if (apply) for (const change of changes) await change();
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", database, databaseHost: target.hostname, machine: os.hostname(), plan, changed: apply ? changes.length : 0 }, null, 2));
} finally {
  await payload.destroy();
}
