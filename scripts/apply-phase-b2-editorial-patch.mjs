import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import os from "node:os";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);
const apply = process.argv.includes("--apply");
const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i].startsWith("--")) args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
}
const patchPath = path.join(root, "docs/owner-content/phase-b2-editorial-patch.json");
const patch = JSON.parse(fs.readFileSync(patchPath, "utf8"));
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const target = new URL(databaseUrl);
const database = decodeURIComponent(target.pathname.slice(1));
const rehearsal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(target.hostname) && (database.startsWith("polezno_editor_phase_a_") || database.startsWith("polezno_editor_phase_b1_")) && args.has("--rehearsal");
const production = database === "polezno_production" && args.has("--allow-production");
if (database !== args.get("--expected-database") || (!rehearsal && !production)) throw new Error("Editorial patch requires an explicit named disposable rehearsal or guarded production target.");
if (production) {
  if (!args.has("--owner-approved") || process.env.NODE_ENV !== "production" || os.hostname() !== "cv8301755.novalocal") throw new Error("Production editorial patch operation requires production runtime and --owner-approved.");
  if (apply && !args.has("--allow-production")) throw new Error("Production editorial patch apply requires explicit --allow-production.");
  assertProductionTarget({ root, expectedDatabase: database, expectedHostname: args.get("--expected-hostname"), expectedSha: args.get("--expected-sha"), backupId: args.get("--backup-id"), databaseName: database });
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
  const conflicts = [];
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
      conflicts.push({ stableId, field: change.field, state: "conflict-preserved" });
      plan.push({ collection, id: isGlobal ? "site-settings" : doc.id, stableId, field: change.field, state: "conflict-preserved" });
    }
  }
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", database, host: os.hostname(), targetSha: args.get("--expected-sha") || null, backupId: args.get("--backup-id") || null, updates: plan.filter((item) => item.state === "will-update").length, unchanged: plan.filter((item) => item.state === "already-applied").length, conflicts, records: plan }, null, 2));
  if (apply) {
    for (const item of plan.filter((entry) => entry.state === "will-update")) {
      const change = patch.changes.find((entry) => (entry.stableId || entry.ownerContentId) === item.stableId && entry.field === item.field && (entry.collection || "excursions") === item.collection);
      if (!change) throw new Error(`Patch entry disappeared for ${item.stableId}.${item.field}.`);
      let current;
      if (item.collection === "site-settings") {
        current = await payload.findGlobal({ slug: "site-settings", depth: 0, overrideAccess: true });
      } else {
        const stableField = change.stableField || (item.collection === "excursions" ? "ownerContentId" : "businessServiceId");
        const matches = await payload.find({ collection: item.collection, where: { [stableField]: { equals: item.stableId } }, limit: 2, depth: 0, overrideAccess: true });
        if (matches.docs.length !== 1 || matches.docs[0].id !== item.id) throw new Error(`Record identity changed for ${item.stableId}; stopping before overwrite.`);
        current = matches.docs[0];
      }
      if (current[change.field] !== change.before) {
        conflicts.push({ stableId: item.stableId, field: change.field, state: current[change.field] === change.after ? "already-applied-concurrent" : "concurrent-conflict-preserved" });
        continue;
      }
      if (item.collection === "site-settings") {
        await payload.updateGlobal({ slug: "site-settings", data: { [change.field]: change.after }, overrideAccess: true });
      } else {
        await payload.update({ collection: item.collection, id: item.id, data: { [change.field]: change.after }, overrideAccess: true });
      }
    }
    console.log(`EDITORIAL_PATCH_APPLIED updates=${plan.filter((item) => item.state === "will-update").length - conflicts.filter((item) => item.state === "concurrent-conflict-preserved").length} conflicts=${conflicts.length}`);
  }
  if (conflicts.length) process.exitCode = 2;
} finally {
  await payload.destroy();
}
process.exit(process.exitCode || 0);
