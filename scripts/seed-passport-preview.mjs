/** Idempotent local-only fixture; refuses every non-local/non-disposable database. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { buildCityMediaEditorialMetadata, isLegacyGeneratedCityMediaCaption } from "../lib/city-media-editorial-metadata.mjs";
import { normalizeManagedText } from "../lib/typography/managed-copy-normalization.mjs";

nextEnv.loadEnvConfig(process.cwd());
const databaseUrl = new URL(process.env.DATABASE_URL || "");
const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1));
if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(databaseUrl.hostname) || !/^polezno_editor_phase_b1_[a-z0-9_]+$/.test(databaseName) || !process.argv.includes("--disposable")) {
  throw new Error("Only explicitly named local Phase B.1 disposable databases are permitted.");
}
const email = process.env.PREVIEW_ADMIN_EMAIL;
const password = process.env.PREVIEW_ADMIN_PASSWORD;
if (!email?.endsWith("@example.test") || !password || password.length < 16) throw new Error("Set PREVIEW_ADMIN_EMAIL (@example.test) and PREVIEW_ADMIN_PASSWORD (16+ chars).");

const contentRoot = path.resolve("docs/owner-content/licensed-city-media");
const manifest = JSON.parse(fs.readFileSync(path.join(contentRoot, "manifest.json"), "utf8"));
const payload = await getPayload({ config: (await import("../payload.config.ts")).default });
const findOne = async (collection, where) => {
  const result = await payload.find({ collection, where, limit: 2, overrideAccess: true, depth: 1 });
  if (result.docs.length > 1) throw new Error(`Duplicate local preview record in ${collection}.`);
  return result.docs[0];
};

try {
  const users = await payload.find({ collection: "users", where: { email: { equals: email } }, limit: 1, overrideAccess: true });
  if (!users.docs.length) await payload.create({ collection: "users", data: { email, password, role: "admin" }, overrideAccess: true, context: { bypassDeleteGuards: true } });

  const cityMedia = new Map();
  for (const photo of manifest.photos) {
    const editorialMetadata = buildCityMediaEditorialMetadata(photo, photo.licenseText || manifest.license);
    const licenseText = editorialMetadata.licenseText;
    const filePath = path.join(contentRoot, photo.filename);
    const bytes = fs.readFileSync(filePath);
    if (crypto.createHash("sha256").update(bytes).digest("hex") !== photo.sha256) throw new Error(`City photo checksum mismatch: ${photo.filename}`);
    let media = await findOne("media", { ownerMediaId: { equals: photo.id } });
    const mediaData = {
      ownerMediaId: photo.id,
      sourceReference: photo.sourcePage,
      alt: photo.alt,
      caption: editorialMetadata.caption,
      visibility: "public",
    };
    if (!media) media = await payload.create({ collection: "media", data: mediaData, file: { data: bytes, mimetype: "image/webp", name: photo.filename, size: bytes.length }, overrideAccess: true });
    else if (isLegacyGeneratedCityMediaCaption(photo, media.caption, manifest.license)) {
      // Refresh only the script's unchanged baseline metadata; preserve owner edits.
      media = await payload.update({ collection: "media", id: media.id, data: mediaData, overrideAccess: true });
    }
    cityMedia.set(photo.id, media);

    let entry = await findOne("photos", { slug: { equals: photo.id } });
    const photoData = {
      title: photo.title,
      slug: photo.id,
      description: photo.title,
      image: media.id,
      imageAlt: photo.alt,
      category: photo.category,
      photoType: "modern",
      year: photo.year,
      place: photo.place,
      authorName: photo.author,
      sourceName: "Wikimedia Commons",
      sourceUrl: photo.sourcePage,
      rightsType: photo.rightsType || "licensed",
      licenseText,
      permissionConfirmed: true,
      moderationStatus: "approved",
      status: "published",
      isHomeHero: photo.homeHero,
    };
    if (!entry) entry = await payload.create({ collection: "photos", data: photoData, overrideAccess: true });
    else if (normalizeManagedText(entry.licenseText || "").value === "CC BY 4.0 - Creative Commons Attribution 4.0 International" || entry.licenseText === `${licenseText} · оптимизировано для сайта (ресайз, WebP)`) {
      await payload.update({ collection: "photos", id: entry.id, data: { licenseText: photoData.licenseText }, overrideAccess: true });
    } else if (entry.category === "people" && entry.isHomeHero === true) {
      await payload.update({ collection: "photos", id: entry.id, data: { isHomeHero: false }, overrideAccess: true });
    }
  }

  // Fill missing city covers or correct the known author-portrait misuse in this disposable preview.
  for (const assignment of manifest.excursionCovers || []) {
    const excursion = await findOne("excursions", { slug: { equals: assignment.slug } });
    const media = cityMedia.get(assignment.photoId);
    const currentCover = typeof excursion?.cover === "object" && excursion.cover ? excursion.cover : null;
    const portraitCover = currentCover?.ownerMediaId?.startsWith("owner-photo-") || /owner-photo-(?:008|021|027|037|055|058|084|101|112)/i.test(String(excursion?.coverUrl || ""));
    if (!excursion || !media || (excursion.cover && !portraitCover) || (excursion.coverUrl && !portraitCover)) continue;
    await payload.update({ collection: "excursions", id: excursion.id, data: { cover: media.id }, overrideAccess: true });
  }

  const ownerPortrait = await findOne("media", { ownerMediaId: { equals: "owner-photo-101" } });
  if (ownerPortrait) {
    const portraitPhoto = await findOne("photos", { slug: { equals: "owner-photo-101" } });
    if (portraitPhoto?.isHomeHero === true) await payload.update({ collection: "photos", id: portraitPhoto.id, data: { isHomeHero: false }, overrideAccess: true });
  }

  const projectHero = cityMedia.get("commons-irkutsk-angara-embankment");
  const project = await findOne("passport-pages", { key: { equals: "project" } });
  if (!project) {
    await payload.create({ collection: "passport-pages", data: { key: "project", title: "Паспорт путешественника", summary: "Физический паспорт и городской путеводитель для тех, кто хочет открыть Иркутск внимательнее.", heroImage: projectHero.id, status: "draft" }, draft: true, overrideAccess: true });
  } else {
    const currentHero = typeof project.heroImage === "object" && project.heroImage ? project.heroImage : null;
    if (currentHero?.ownerMediaId?.startsWith("owner-photo-")) await payload.update({ collection: "passport-pages", id: project.id, data: { heroImage: projectHero.id }, draft: true, overrideAccess: true });
  }

  for (const [name, slug] of [["Отели", "hotels"], ["Рестораны и кафе", "cafes"], ["Сувенирные лавки", "souvenirs"], ["Музеи", "museums"], ["Галереи", "galleries"], ["Магазины", "shops"]]) {
    if (!await findOne("passport-categories", { slug: { equals: slug } })) await payload.create({ collection: "passport-categories", data: { name, slug, status: "draft" }, draft: true, overrideAccess: true });
  }
  console.log(`DISPOSABLE_PASSPORT_PREVIEW_READY database=${databaseName} licensedCityPhotos=${manifest.photos.length}`);
} finally {
  await payload.destroy();
}
process.exit(0);
