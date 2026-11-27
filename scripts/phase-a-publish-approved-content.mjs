import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { loadOwnerPackFromFile } from "../lib/content-intake/load.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);

function argsOf(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index].startsWith("--")) values.set(argv[index], argv[index + 1] && !argv[index + 1].startsWith("--") ? argv[++index] : true);
  }
  return values;
}

async function main() {
  const args = argsOf(process.argv.slice(2));
  const publish = args.has("--publish");
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  const db = new URL(databaseUrl);
  const dbName = db.pathname.slice(1);
  if (args.get("--expected-database") !== dbName) {
    throw new Error("Pass --expected-database with the exact DATABASE_URL database name.");
  }
  const local = ["localhost", "127.0.0.1", "::1"].includes(db.hostname);
  if (!local && (!args.has("--allow-production") || !args.has("--owner-approved"))) {
    throw new Error("Remote publish requires both --allow-production and --owner-approved.");
  }

  const pack = loadOwnerPackFromFile();
  if (pack.ownerConfirmedAt !== "2026-11-27" || pack.excursions.length !== 9) {
    throw new Error("Approved Phase A pack is incomplete or has changed; refusing to publish.");
  }
  for (const excursion of pack.excursions) {
    if (!excursion.ownerConfirmed || !excursion.publicationApproval) {
      throw new Error(`Owner approval is missing for ${excursion.ownerContentId}.`);
    }
  }

  const { BUSINESS_DIRECTIONS } = await import("../lib/business-constants.ts");
  const { default: config } = await import("../payload.config.ts");
  const payload = await getPayload({ config });
  try {
    const excursionDocs = [];
    for (const source of pack.excursions) {
      const result = await payload.find({ collection: "excursions", where: { ownerContentId: { equals: source.ownerContentId } }, limit: 2, overrideAccess: true });
      if (result.docs.length !== 1) throw new Error(`Expected one CMS record for ${source.ownerContentId}; found ${result.docs.length}.`);
      const doc = result.docs[0];
      if (doc.slug !== source.slug || doc.ownerTermsConfirmed !== true || (!doc.priceOnRequest && !doc.price && !doc.pricingOptions?.length)) {
        throw new Error(`Slug, owner approval, or price structure check failed for ${source.ownerContentId}.`);
      }
      excursionDocs.push(doc);
    }

    const serviceDocs = [];
    for (const source of BUSINESS_DIRECTIONS) {
      const result = await payload.find({ collection: "business-services", where: { businessServiceId: { equals: source.id } }, limit: 2, overrideAccess: true });
      if (result.docs.length !== 1) throw new Error(`Expected one CMS record for B2B ${source.id}; found ${result.docs.length}.`);
      if (result.docs[0].slug !== source.slug || !result.docs[0].conditions?.includes("запрос")) {
        throw new Error(`Slug or request-only terms check failed for B2B ${source.id}.`);
      }
      serviceDocs.push(result.docs[0]);
    }

    const collisions = new Set();
    for (const doc of [...excursionDocs, ...serviceDocs]) {
      if (collisions.has(doc.slug)) throw new Error(`Duplicate slug in the approved set: ${doc.slug}.`);
      collisions.add(doc.slug);
    }
    const plan = [
      ...excursionDocs.filter((doc) => doc.status !== "published").map((doc) => ({ collection: "excursions", id: doc.id, slug: doc.slug })),
      ...serviceDocs.filter((doc) => doc.status !== "published").map((doc) => ({ collection: "business-services", id: doc.id, slug: doc.slug })),
    ];
    console.log(JSON.stringify({ mode: publish ? "publish" : "dry-run", database: dbName, approvedExcursions: excursionDocs.length, approvedBusinessServices: serviceDocs.length, changed: plan }, null, 2));
    if (!publish) return;

    for (const item of plan) {
      await payload.update({ collection: item.collection, id: item.id, data: { status: "published" }, overrideAccess: true });
    }
    console.log(`PHASE_A_CONTENT_PUBLISHED changed=${plan.length} preservedExisting=${14 - plan.length}`);
  } finally {
    await payload.destroy();
  }
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : "Phase A publish failed.");
  process.exitCode = 1;
});
