import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { loadOwnerPackFromFile } from "../lib/content-intake/load.ts";
import { OWNER_PHOTO_MANIFEST } from "../lib/owner-photo-manifest.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required for the local Phase A seed.");

  const parsedDatabaseUrl = new URL(databaseUrl);
  const databaseName = parsedDatabaseUrl.pathname.replace(/^\//, "");
  if (
    !["localhost", "127.0.0.1", "::1"].includes(parsedDatabaseUrl.hostname) ||
    !databaseName.startsWith("polezno_editor_phase_a_test")
  ) {
    throw new Error("Refusing to seed: DATABASE_URL must target a localhost polezno_editor_phase_a_test database.");
  }

  const pack = loadOwnerPackFromFile();
  if (!pack.excursions.length) throw new Error("Owner content pack has no excursion drafts.");

  const { default: config } = await import("../payload.config.ts");
  const payload = await getPayload({ config });
  let created = 0;
  let skipped = 0;
  const { BUSINESS_DIRECTIONS } = await import("../lib/business-constants.ts");
  const photoDir = process.env.PHASE_A_OWNER_PHOTO_DIR;
  const photoMedia = new Map();
  try {
    if (photoDir) {
      for (const [filename, id, title, alt, category] of OWNER_PHOTO_MANIFEST) {
        const source = path.join(photoDir, filename);
        if (!fs.existsSync(source)) throw new Error(`Owner photo is missing: ${source}`);
        const existing = await payload.find({ collection: "media", where: { ownerMediaId: { equals: id } }, limit: 1 });
        let media = existing.docs[0];
        if (media) {
          const stored = path.join(root, "public", "media", media.filename);
          if (!fs.existsSync(stored)) {
            throw new Error(`Stable media record ${id} exists but its shared file is missing: ${stored}`);
          }
          media = await payload.update({ collection: "media", id: media.id, data: {
            sourceReference: `owner-content-private/фото на сайт/${filename}`,
            alt, caption: title, visibility: "public",
          } });
        } else {
          const data = fs.readFileSync(source);
          media = await payload.create({
            collection: "media",
            data: { ownerMediaId: id, sourceReference: `Фото на сайт/${filename}`, alt, caption: title, visibility: "public" },
            file: { data, mimetype: "image/jpeg", name: filename, size: data.length },
          });
        }
        photoMedia.set(filename, media.id);
        const photoSlug = id;
        const photoExisting = await payload.find({ collection: "photos", where: { slug: { equals: photoSlug } }, limit: 1 });
        const isHomeHero = filename === "101.jpg";
        if (!photoExisting.docs[0]) await payload.create({ collection: "photos", data: {
          title, slug: photoSlug, status: "published", moderationStatus: "approved", image: media.id,
          description: title, category, photoType: "modern", place: "Иркутск", sourceName: "Фото предоставлено владелицей сайта",
          rightsType: "user_permission", permissionConfirmed: true, imageAlt: alt, isHomeHero,
          publishedAt: new Date().toISOString(),
        } });
        else await payload.update({ collection: "photos", id: photoExisting.docs[0].id, data: {
          image: media.id, imageAlt: alt, isHomeHero, status: "published", moderationStatus: "approved",
          rightsType: "user_permission", permissionConfirmed: true,
        } });
      }
      const author = await payload.findGlobal({ slug: "site-settings", overrideAccess: true });
      const authorMediaId = photoMedia.get("055.jpg");
      if (authorMediaId && String(author.authorPhoto ?? "") !== String(authorMediaId)) {
        await payload.updateGlobal({ slug: "site-settings", data: { authorPhoto: authorMediaId }, overrideAccess: true });
      }
    }

    for (const direction of BUSINESS_DIRECTIONS) {
      const found = await payload.find({ collection: "business-services", where: { businessServiceId: { equals: direction.id } }, limit: 1 });
      if (found.docs.length) continue;
      await payload.create({ collection: "business-services", data: {
        businessServiceId: direction.id, slug: direction.slug, number: direction.number, taskType: direction.taskType,
        status: "draft", title: direction.title, subtitle: direction.subtitle, description: direction.description,
        conditions: direction.conditions, tagsText: direction.tags.join("\n"), examplesText: direction.examples.join("\n"),
      } });
    }

    for (const excursion of pack.excursions) {
      const existing = await payload.find({
        collection: "excursions",
        where: { ownerContentId: { equals: excursion.ownerContentId } },
        limit: 1,
      });
      if (existing.docs.length) {
        skipped += 1;
        continue;
      }

      const slugMatch = await payload.find({
        collection: "excursions",
        where: { slug: { equals: excursion.slug } },
        limit: 1,
      });
      if (slugMatch.docs.length) throw new Error(`Slug collision for ${excursion.ownerContentId}; no record was overwritten.`);

      await payload.create({
        collection: "excursions",
        data: {
          ownerContentId: excursion.ownerContentId,
          sourceReference: excursion.provenance?.source ?? pack.source ?? undefined,
          title: excursion.title ?? "",
          slug: excursion.slug ?? "",
          status: "draft",
          format: excursion.format ?? "walking",
          shortDescription: excursion.shortDescription ?? "",
          fullDescription: excursion.fullDescription,
          duration: excursion.durationMinutes,
          durationText: excursion.durationText,
          groupSize: excursion.groupSize,
          meetingPoint: excursion.meetingPoint,
          transport: excursion.transport,
          priceOnRequest: excursion.priceOnRequest ?? false,
          price: excursion.price?.amount,
          pricingDetails: excursion.pricingDetails,
          pricingOptions: excursion.pricingOptions,
          bookingCta: "Записаться на экскурсию",
          // Owner portraits are editorial assets; do not imply they depict a specific tour.
          ownerTermsConfirmed: excursion.ownerConfirmed === true && pack.ownerConfirmedAt != null,
          includes: excursion.included?.map((item) => ({ item })),
          excludes: excursion.notIncluded?.map((item) => ({ item })),
          isFeatured: false,
          showInRoutesPage: true,
        },
      });
      created += 1;
    }
    console.log(`Phase A local drafts: ${created} created, ${skipped} already present. All records remain unpublished.`);
  } finally {
    await payload.destroy();
  }
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : "Phase A seed failed.");
  process.exitCode = 1;
});
