import path from "node:path";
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
  try {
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
