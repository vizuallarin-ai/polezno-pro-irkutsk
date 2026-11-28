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
if (patch.patchVersion !== 1 || patch.changes.length !== 7) throw new Error("Unexpected editorial patch manifest.");
const { default: config } = await import("../payload.config.ts");
const payload = await getPayload({ config });
try {
  const plan = [];
  for (const change of patch.changes) {
    const found = await payload.find({
      collection: "excursions",
      where: { ownerContentId: { equals: change.ownerContentId } },
      limit: 2,
      depth: 0,
      overrideAccess: true,
    });
    if (found.docs.length !== 1) throw new Error(`Expected one record for ${change.ownerContentId}; got ${found.docs.length}.`);
    const doc = found.docs[0];
    if (doc.slug !== change.slug) throw new Error(`Slug mismatch for ${change.ownerContentId}; preserving record.`);
    if (doc[change.field] === change.after) {
      plan.push({ id: doc.id, ownerContentId: change.ownerContentId, state: "already-applied" });
    } else if (doc[change.field] === change.before) {
      plan.push({ id: doc.id, ownerContentId: change.ownerContentId, state: "will-update" });
    } else {
      throw new Error(`Conflict at ${change.ownerContentId}.${change.field}; current value differs from both before and after. No records were changed.`);
    }
  }
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", database, updates: plan.filter((item) => item.state === "will-update").length, unchanged: plan.filter((item) => item.state === "already-applied").length, records: plan }, null, 2));
  if (apply) {
    for (const item of plan.filter((entry) => entry.state === "will-update")) {
      const change = patch.changes.find((entry) => entry.ownerContentId === item.ownerContentId);
      if (!change) throw new Error(`Patch entry disappeared for ${item.ownerContentId}.`);
      await payload.update({ collection: "excursions", id: item.id, data: { [change.field]: change.after }, overrideAccess: true });
    }
    console.log(`EDITORIAL_PATCH_APPLIED updates=${plan.filter((item) => item.state === "will-update").length}`);
  }
} finally {
  await payload.destroy();
}
process.exit(0);