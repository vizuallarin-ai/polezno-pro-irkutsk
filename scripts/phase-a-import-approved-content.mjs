import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { loadOwnerPackFromFile } from "../lib/content-intake/load.ts";
import { BUSINESS_DIRECTIONS } from "../lib/business-constants.ts";
import { mapBusinessServiceToPayload, mapExcursionToPayload } from "../lib/phase-a-content-mapping.mjs";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);

function parseArgs(argv) {
  const args = new Map();
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) continue;
    args.set(argv[i], argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true);
  }
  return args;
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function assertApprovedManifest(pack, manifest) {
  if (manifest.manifestVersion !== 1 || manifest.packVersion !== pack.packVersion || manifest.ownerConfirmedAt !== pack.ownerConfirmedAt) {
    throw new Error("Approved content manifest does not match the owner pack.");
  }
  if (sha256(path.join(root, "docs/owner-content/pack.json")) !== manifest.packSha256 || sha256(path.join(root, "docs/owner-content/photo-manifest.json")) !== manifest.photoManifestSha256) {
    throw new Error("Approved owner content or photo manifest checksum mismatch.");
  }
  if (pack.ownerConfirmedAt !== "2026-11-27" || pack.excursions.length !== manifest.excursions || BUSINESS_DIRECTIONS.length !== manifest.businessServices || manifest.photos !== 9) {
    throw new Error("Approved manifest counts or approval date mismatch.");
  }
  for (const excursion of pack.excursions) {
    if (!excursion.ownerConfirmed || !excursion.publicationApproval || !excursion.ownerContentId || !excursion.slug) {
      throw new Error(`Owner approval or stable identity missing: ${excursion.ownerContentId || "unknown"}.`);
    }
  }
}

function readBuiltSha() {
  const identityPath = path.join(root, ".next", "release-identity.json");
  if (!fs.existsSync(identityPath)) throw new Error("Built release identity is missing.");
  const identity = JSON.parse(fs.readFileSync(identityPath, "utf8"));
  return identity.commitSha;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const dbUrl = process.env.DATABASE_URL;
  const expectedDb = args.get("--expected-database");
  const expectedHost = args.get("--expected-hostname");
  const expectedSha = args.get("--expected-sha");
  const production = args.has("--allow-production");
  const rehearsal = args.has("--rehearsal");
  const apply = args.has("--apply");
  if (!dbUrl || !expectedDb || !expectedHost) throw new Error("DATABASE_URL, --expected-database, and --expected-hostname are required.");
  if (production && rehearsal) throw new Error("Choose production or rehearsal mode, not both.");
  if (!production && !rehearsal) throw new Error("Explicit --allow-production or --rehearsal is required.");
  const db = new URL(dbUrl);
  const dbName = decodeURIComponent(db.pathname.slice(1));
  if (dbName !== expectedDb) throw new Error("DATABASE_URL does not match the exact expected database name.");

  if (production) {
    if (readBuiltSha() !== expectedSha) throw new Error("Production target SHA does not match the built application identity.");
    assertProductionTarget({ root, expectedDatabase: expectedDb, expectedHostname: expectedHost, expectedSha, backupId: args.get("--backup-id"), databaseName: dbName });
  } else {
    if (!/^(localhost|127\.0\.0\.1|::1)$/.test(db.hostname) || !dbName.startsWith("polezno_editor_phase_a_")) {
      throw new Error("Rehearsal mode is restricted to named localhost Phase A databases.");
    }
    if (expectedHost !== os.hostname()) throw new Error("Rehearsal hostname does not match this runner.");
  }

  const pack = loadOwnerPackFromFile();
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "docs/owner-content/approved-content-manifest.json"), "utf8"));
  assertApprovedManifest(pack, manifest);
  const config = (await import("../payload.config.ts")).default;
  const payload = await getPayload({ config });
  const creates = [];
  const unchanged = [];
  try {
    const usedSlugs = new Set();
    const desired = [
      ...pack.excursions.map((doc) => ({ collection: "excursions", key: "ownerContentId", id: doc.ownerContentId, slug: doc.slug, data: mapExcursionToPayload(doc, pack) })),
      ...BUSINESS_DIRECTIONS.map((doc) => ({ collection: "business-services", key: "businessServiceId", id: doc.id, slug: doc.slug, data: mapBusinessServiceToPayload(doc) })),
    ];
    // Validate both live and version enum contracts before the first content write.
    const formats = await payload.db.pool.query(
      "SELECT t.typname, e.enumlabel FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid WHERE t.typname IN ('enum_excursions_format','enum__excursions_v_version_format')",
    );
    for (const enumName of ["enum_excursions_format", "enum__excursions_v_version_format"]) {
      const allowed = new Set(formats.rows.filter((row) => row.typname === enumName).map((row) => row.enumlabel));
      for (const item of desired.filter((doc) => doc.collection === "excursions")) {
        if (!allowed.has(item.data.format)) throw new Error(`Schema preflight failed: ${enumName} is missing ${item.data.format}; apply the versioned format migration first.`);
      }
    }
    for (const item of desired) {
      if (usedSlugs.has(item.slug)) throw new Error(`Duplicate approved slug: ${item.slug}`);
      usedSlugs.add(item.slug);
      const existing = await payload.find({ collection: item.collection, where: { [item.key]: { equals: item.id } }, limit: 2, overrideAccess: true });
      if (existing.docs.length > 1) throw new Error(`Duplicate stable content ID ${item.id}; refusing ambiguous import.`);
      const slugOwner = await payload.find({ collection: item.collection, where: { slug: { equals: item.slug } }, limit: 2, overrideAccess: true });
      if (!existing.docs.length && slugOwner.docs.length) throw new Error(`Slug collision for ${item.slug}; no records were overwritten.`);
      const result = { collection: item.collection, id: item.id, slug: item.slug, action: existing.docs.length ? "preserve-existing" : "create-draft" };
      (existing.docs.length ? unchanged : creates).push(result);
    }

    console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", targetDatabase: dbName, targetHost: production ? expectedHost : os.hostname(), targetSha: production ? expectedSha : null, backupId: production ? args.get("--backup-id") : null, created: creates, preserved: unchanged }, null, 2));
    if (!apply) return;
    for (const item of desired.filter((doc) => creates.some((plan) => plan.collection === doc.collection && plan.id === doc.id))) {
      const started = Date.now();
      console.log(JSON.stringify({ event: "create:start", collection: item.collection, ownerId: item.id }));
      // A stalled CLI must not silently retain a DB connection indefinitely. Closing
      // the process also closes its connection, rolling back any open transaction.
      const watchdog = setTimeout(() => {
        console.error(JSON.stringify({ event: "create:timeout", ownerId: item.id, elapsedMs: Date.now() - started }));
        process.exit(124);
      }, 60000);
      try {
        await payload.create({ collection: item.collection, data: item.data, overrideAccess: true });
        console.log(JSON.stringify({ event: "create:complete", ownerId: item.id, elapsedMs: Date.now() - started }));
      } catch (error) {
        // Report the SQL cause before cleanup: adapter shutdown can itself wait
        // for a failed transaction. Never print query parameters or credentials.
        let cause = error;
        for (let depth = 0; cause && depth < 5; depth += 1, cause = cause.cause) {
          console.error(JSON.stringify({ event: "create:error", ownerId: item.id, depth,
            name: cause.name, code: cause.code,
            message: cause.code ? cause.message : String(cause.message || "Unknown error").split("\n")[0],
            stack: args.has("--diagnostics") && rehearsal ? cause.stack?.split("\n").filter((line) => line.trim().startsWith("at ")).slice(0, 8) : undefined }));
        }
        throw new Error(`Content create failed for ${item.id}; inspect the diagnostic error code.`);
      } finally {
        clearTimeout(watchdog);
      }
    }
    console.log(`PHASE_A_IMPORT_PASS created=${creates.length} preserved=${unchanged.length} published=0`);
  } finally {
    console.log(JSON.stringify({ event: "payload:destroy:start" }));
    const shutdownWatchdog = setTimeout(() => {
      console.error(JSON.stringify({ event: "payload:destroy:timeout" }));
      process.exit(124);
    }, 10000);
    try { await payload.destroy(); }
    finally { clearTimeout(shutdownWatchdog); }
    console.log(JSON.stringify({ event: "payload:destroy:complete" }));
  }
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : "Phase A approved import failed.");
  process.exit(1);
});
