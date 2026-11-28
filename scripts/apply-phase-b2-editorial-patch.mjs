import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);
const apply = process.argv.includes("--apply");
const patchPath = path.join(root, "docs/owner-content/phase-b2-editorial-patch.json");
const patch = JSON.parse(fs.readFileSync(patchPath, "utf8"));
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const target = new URL(databaseUrl);
const database = target.pathname.slice(1);
if (!["localhost", "127.0.0.1", "::1"].includes(target.hostname) || !(database.startsWith("polezno_editor_phase_a_") || database.startsWith("polezno_editor_phase_b1_"))) {
  throw new Error("Editorial patch rehearsal is restricted to a local Phase A/B.1 disposable database.");
}
if (patch.patchVersion !== 2 || patch.changes.length !== 22) throw new Error("Unexpected editorial patch manifest.");
const allowedFields = {
  excursions: new Set(["pricingDetails", "shortDescription", "fullDescription"]),
  "business-services": new Set(["description"]),
  "site-settings": new Set(["projectDescriptor", "heroSubtitle"]),
};
const { default: config } = await import("../payload.config.ts");
const payload = await getPayload({ config });
try {
  const plan = [];
  for (const change of patch.changes) {
    const collection = change.collection || "excursions";
    const stableField = change.stableField || "ownerContentId";
    const stableId = change.stableId || change.ownerContentId;
    if (!allowedFields[collection]?.has(change.field) || !stableId) {
      throw new Error(`Unsupported editorial patch target ${collection}.${change.field}.`);
    }
    if (collection === "site-settings" && stableId !== "site-settings") {
      throw new Error("Invalid stable global identifier for site-settings.");
    }
    const isGlobal = collection === "site-settings";
    const expectedStableField = collection === "excursions" ? "ownerContentId" : collection === "business-services" ? "businessServiceId" : null;
    if (!isGlobal && stableField !== expectedStableField) throw new Error(`Invalid stable identifier field for ${collection}.`);
    let doc;
    if (isGlobal) {
      if (change.slug !== "site-settings") throw new Error("Invalid site-settings global slug.");
      doc = await payload.findGlobal({ slug: "site-settings", depth: 0, overrideAccess: true });
    } else {
      const found = await payload.find({
        collection,
        where: { [stableField]: { equals: stableId } },
        limit: 2,
        depth: 0,
        overrideAccess: true,
      });
      if (found.docs.length !== 1) throw new Error(`Expected one record for ${stableId}; got ${found.docs.length}.`);
      doc = found.docs[0];
    }
    if (!isGlobal && doc.slug !== change.slug) throw new Error(`Slug mismatch for ${stableId}; preserving record.`);
    if (doc[change.field] === change.after) {
      plan.push({ collection, id: isGlobal ? "site-settings" : doc.id, stableId, field: change.field, state: "already-applied" });
    } else if (doc[change.field] === change.before) {
      plan.push({ collection, id: isGlobal ? "site-settings" : doc.id, stableId, field: change.field, state: "will-update" });
    } else {
      throw new Error(`Conflict at ${stableId}.${change.field}; current value differs from both before and after. No records were changed.`);
    }
  }
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", database, updates: plan.filter((item) => item.state === "will-update").length, unchanged: plan.filter((item) => item.state === "already-applied").length, records: plan }, null, 2));
  if (apply) {
    for (const item of plan.filter((entry) => entry.state === "will-update")) {
      const change = patch.changes.find((entry) => (entry.stableId || entry.ownerContentId) === item.stableId && entry.field === item.field && (entry.collection || "excursions") === item.collection);
      if (!change) throw new Error(`Patch entry disappeared for ${item.stableId}.${item.field}.`);
      if (item.collection === "site-settings") {
        await payload.updateGlobal({ slug: "site-settings", data: { [change.field]: change.after }, overrideAccess: true });
      } else {
        await payload.update({ collection: item.collection, id: item.id, data: { [change.field]: change.after }, overrideAccess: true });
      }
    }
    console.log(`EDITORIAL_PATCH_APPLIED updates=${plan.filter((item) => item.state === "will-update").length}`);
  }
} finally {
  await payload.destroy();
}
process.exit(0);
