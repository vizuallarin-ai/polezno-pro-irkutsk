import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { loadOwnerPackFromFile } from "../lib/content-intake/load.ts";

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
      const photoPlan = [
        ["008.jpg", "owner-photo-008", "Иркутская архитектура и прогулка", "Человек у здания в Иркутске", "streets"],
        ["021.jpg", "owner-photo-021", "Макет деревянного дома", "Макет деревянного дома с резными деталями", "wooden"],
        ["027.jpg", "owner-photo-027", "Алёна у деревянного фасада", "Алёна Ямщикова у деревянного фасада в Иркутске", "people"],
        ["037.jpg", "owner-photo-037", "Алёна в деревянном проёме", "Алёна Ямщикова в деревянном проёме", "people"],
        ["055.jpg", "owner-photo-055", "Портрет Алёны у деревянной двери", "Алёна Ямщикова у деревянной двери", "people"],
        ["058.jpg", "owner-photo-058", "Портрет Алёны среди зелени", "Портрет Алёны Ямщиковой среди зелени", "people"],
        ["084.jpg", "owner-photo-084", "Алёна и городской пейзаж", "Алёна Ямщикова на фоне города", "people"],
        ["101.jpg", "owner-photo-101", "Алёна на фоне неба", "Алёна Ямщикова на фоне неба и города", "people"],
        ["112.jpg", "owner-photo-112", "Алёна у Ангары", "Алёна Ямщикова на набережной у Ангары", "people"],
      ];
      for (const [filename, id, title, alt, category] of photoPlan) {
        const source = path.join(photoDir, filename);
        if (!fs.existsSync(source)) throw new Error(`Owner photo is missing: ${source}`);
        const existing = await payload.find({ collection: "media", where: { ownerMediaId: { equals: id } }, limit: 1 });
        let media = existing.docs[0];
        if (!media) {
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
        if (!photoExisting.docs[0]) await payload.create({ collection: "photos", data: {
          title, slug: photoSlug, status: "published", moderationStatus: "approved", image: media.id,
          description: title, category, photoType: "modern", place: "Иркутск", sourceName: "Фото предоставлено владелицей сайта",
          rightsType: "user_permission", permissionConfirmed: true, imageAlt: alt, publishedAt: new Date().toISOString(),
        } });
      }
      const heroPhoto = await payload.find({ collection: "photos", where: { slug: { equals: "owner-photo-101" } }, limit: 1 });
      if (heroPhoto.docs[0]) await payload.update({ collection: "photos", id: heroPhoto.docs[0].id, data: { publishedAt: new Date(Date.now() + 60_000).toISOString() } });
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
          cover: excursion.ownerContentId.includes("neklassika") || excursion.ownerContentId.includes("karl-marx") ? photoMedia.get("055.jpg") : excursion.ownerContentId.includes("baikal") ? photoMedia.get("101.jpg") : photoMedia.get("027.jpg"),
          ownerTermsConfirmed: false,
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

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Phase A seed failed.");
  process.exitCode = 1;
});
