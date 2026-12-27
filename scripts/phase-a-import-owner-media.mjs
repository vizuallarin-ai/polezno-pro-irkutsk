import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";
import { OWNER_PHOTO_MANIFEST } from "../lib/owner-photo-manifest.ts";
import { restoreApprovedMissingOriginal } from "../payload/hooks/verified-media-restore.ts";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);

function argsOf(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    if (!argv[index].startsWith("--")) continue;
    values.set(argv[index], argv[index + 1] && !argv[index + 1].startsWith("--") ? argv[++index] : true);
  }
  return values;
}

async function main() {
  const args = argsOf(process.argv.slice(2));
  const databaseUrl = process.env.DATABASE_URL;
  const sourceDir = process.env.PHASE_A_OWNER_PHOTO_DIR;
  const expectedIndex = process.argv.indexOf("--expected-database");
  const expectedDatabase = expectedIndex >= 0 ? process.argv[expectedIndex + 1] : undefined;
  if (!databaseUrl || !sourceDir || !expectedDatabase) throw new Error("DATABASE_URL, PHASE_A_OWNER_PHOTO_DIR, and --expected-database are required.");
  const db = new URL(databaseUrl);
  const dbName = db.pathname.slice(1);
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(db.hostname);
  const rehearsal = localHost && /^polezno_editor_phase_(?:a_|b1_)[a-z0-9_]+$/.test(dbName);
  const production = dbName === "polezno_production";
  if (dbName !== expectedDatabase) throw new Error("DATABASE_URL does not match --expected-database.");
  if (!rehearsal && !production) throw new Error("Target database must be a named Phase A/Phase B.1 rehearsal database or polezno_production.");
  let backupId = null;
  let expectedSha = null;
  if (production) {
    const expectedHostname = args.get("--expected-hostname");
    expectedSha = args.get("--expected-sha");
    backupId = args.get("--backup-id");
    if (!args.has("--allow-production")) throw new Error("Production media import requires explicit --allow-production.");
    assertProductionTarget({ root, expectedDatabase: expectedDatabase, expectedHostname, expectedSha, backupId, databaseName: dbName });
  } else if (!args.has("--rehearsal")) throw new Error("Media rehearsal requires explicit --rehearsal.");
  for (const [filename] of OWNER_PHOTO_MANIFEST) {
    if (!fs.existsSync(path.join(sourceDir, filename))) throw new Error(`Missing owner photo: ${filename}`);
  }

  const { default: config } = await import("../payload.config.ts");
  const checksumManifest = JSON.parse(fs.readFileSync(path.join(root, "docs/owner-content/photo-manifest.json"), "utf8"));
  if (checksumManifest.rightsConfirmed !== true || checksumManifest.photos.length !== 9) throw new Error("Photo rights or approved photo manifest is incomplete.");
  const checksums = new Map(checksumManifest.photos.map((photo) => [photo.filename, photo.sha256]));
  for (const [filename] of OWNER_PHOTO_MANIFEST) {
    const digest = crypto.createHash("sha256").update(fs.readFileSync(path.join(sourceDir, filename))).digest("hex");
    if (digest !== checksums.get(filename)) throw new Error(`Checksum mismatch for ${filename}; refusing media import.`);
  }
  const payload = await getPayload({ config });
  const changes = [];
  try {
    const photoMedia = new Map();
    for (const [filename, id, title, alt, category] of OWNER_PHOTO_MANIFEST) {
      const source = path.join(sourceDir, filename);
      const mediaResult = await payload.find({ collection: "media", where: { ownerMediaId: { equals: id } }, limit: 2, overrideAccess: true });
      if (mediaResult.docs.length > 1) throw new Error(`Duplicate ownerMediaId ${id}; refusing to select one implicitly.`);
      const existing = mediaResult.docs[0];
      const storedFile = existing?.filename ? path.join(root, "public", "media", existing.filename) : null;
      const filePresent = Boolean(storedFile && fs.existsSync(storedFile));
      if (filePresent && Number.isFinite(Number(existing.filesize)) && fs.statSync(storedFile).size !== Number(existing.filesize)) {
        throw new Error(`Stored owner media size does not match its Payload metadata (${filename}); preserving it and refusing an overwrite.`);
      }
      const mediaAction = existing ? filePresent ? "reuse" : "restore-missing-file" : "create";
      changes.push({ filename, ownerMediaId: id, mediaAction, photoSlug: id, isHomeHero: false });
      if (!args.has("--import")) {
        if (existing) photoMedia.set(filename, existing.id);
        continue;
      }

      let media = existing;
      if (!media || !filePresent) {
        const bytes = fs.readFileSync(source);
        const data = {
          ownerMediaId: id,
          sourceReference: `owner-content-private/фото на сайт/${filename}`,
          alt,
          caption: title,
          visibility: "public",
        };
        if (existing) {
          if (production && (!args.has("--owner-approved") || !args.has("--exclusive-media-recovery"))) throw new Error("Missing original recovery requires separately approved exclusive maintenance.");
          await restoreApprovedMissingOriginal({ payload, root, id: existing.id, incoming: data, file: { data: bytes, mimetype: "image/jpeg", name: filename } });
        } else {
          media = await payload.create({ collection: "media", data, file: { data: bytes, mimetype: "image/jpeg", name: filename, size: bytes.length }, overrideAccess: true });
        }
      } else {
        // Payload may convert source JPEGs to WebP. Reuse the stable CMS record and
        // its file without overwriting administrator-managed metadata or content.
      }
      photoMedia.set(filename, media.id);

      const photoResult = await payload.find({ collection: "photos", where: { slug: { equals: id } }, limit: 2, overrideAccess: true });
      if (photoResult.docs.length > 1) throw new Error(`Duplicate owner photo entry ${id}; refusing to select one implicitly.`);
      const photoData = {
        title, slug: id, status: "published", moderationStatus: "approved", image: media.id,
        description: title, category, photoType: "modern", place: "Иркутск",
        sourceName: "Фото предоставлено владелицей сайта", rightsType: "user_permission",
        permissionConfirmed: true, imageAlt: alt, isHomeHero: false,
      };
      if (!photoResult.docs[0]) await payload.create({ collection: "photos", data: photoData, overrideAccess: true });
      else if (photoResult.docs[0].isHomeHero === true) {
        // Owner-provided portraits remain author assets and must not be selected as city heroes.
        await payload.update({ collection: "photos", id: photoResult.docs[0].id, data: { isHomeHero: false }, overrideAccess: true });
      }
    }

    const result = await payload.findGlobal({ slug: "site-settings", overrideAccess: true });
    const authorMediaId = photoMedia.get("055.jpg");
    if (args.has("--import") && authorMediaId && !result.authorPhoto) {
      await payload.updateGlobal({ slug: "site-settings", data: { authorPhoto: authorMediaId }, overrideAccess: true });
    }
    console.log(JSON.stringify({ mode: args.has("--import") ? "import" : "dry-run", database: dbName, targetHostname: os.hostname(), targetSha: expectedSha, backupId, media: changes }, null, 2));
  } finally {
    await payload.destroy();
  }
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : "Phase A media import failed.");
  process.exitCode = 1;
});
