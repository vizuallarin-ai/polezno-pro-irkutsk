import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { getPayload } from "payload";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);

function parseArgs(argv) {
  const result = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--")) continue;
    result.set(key, argv[index + 1] && !argv[index + 1].startsWith("--") ? argv[++index] : true);
  }
  return result;
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function relationId(value) {
  if (value && typeof value === "object" && "id" in value) return value.id;
  return value ?? null;
}

function equalPhoto(existing, expected, mediaId) {
  return existing.title === expected.title &&
    existing.slug === expected.id &&
    existing.status === "published" &&
    existing.moderationStatus === "approved" &&
    relationId(existing.image) === mediaId &&
    existing.category === expected.category &&
    existing.photoType === expected.photoType &&
    existing.authorName === expected.photographer &&
    existing.sourceName === expected.sourceName &&
    existing.rightsType === "user_permission" &&
    existing.permissionConfirmed === true &&
    existing.imageAlt === expected.alt &&
    existing.isHomeHero === expected.isHomeHero;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const target = args.get("--target") ?? "local";
  const expectedDatabase = args.get("--expected-database");
  const databaseUrl = process.env.DATABASE_URL;
  if (!expectedDatabase || !databaseUrl) {
    throw new Error("Expected an exact database name and DATABASE_URL.");
  }

  const database = new URL(databaseUrl);
  const actualDatabase = database.pathname.replace(/^\//, "");
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(database.hostname);
  const releaseSha = args.get("--release-sha");
  const backupId = args.get("--backup-id");
  const previousSha = args.get("--previous-sha");
  if (actualDatabase !== expectedDatabase) {
    throw new Error("Owner photo import refused because the database does not match --expected-database.");
  }

  if (target === "local") {
    if (!localHost || !/^polezno_editor_owner_req_[a-z0-9_]+$/.test(actualDatabase)) {
      throw new Error("Local owner photo import is limited to polezno_editor_owner_req_* disposable databases.");
    }
  } else if (target === "rehearsal") {
    if (!localHost || !/^irkportal_phase15_rel[a-z0-9]+$/.test(actualDatabase) ||
        !/^[0-9a-f]{40}$/.test(releaseSha || "")) {
      throw new Error("Owner photo rehearsal requires the exact local restored release database and SHA.");
    }
  } else if (target === "production") {
    if (!localHost || actualDatabase !== "polezno_production" ||
        os.hostname() !== "cv8301755.novalocal" || process.env.NODE_ENV !== "production" ||
        !/^[0-9a-f]{40}$/.test(releaseSha || "") ||
        !/^\d{8}T\d{6}Z$/.test(backupId || "") ||
        !/^[0-9a-f]{40}$/.test(previousSha || "")) {
      throw new Error("Production owner photo import requires the exact production host, database, release, and backup identity.");
    }
    const activeReleaseSha = fs.readFileSync(path.join(root, ".phase-a-source-sha"), "utf8").trim();
    if (activeReleaseSha !== releaseSha) {
      throw new Error("Production import refused because the staged application SHA differs from the release SHA.");
    }
    const releaseManifestPath = `/var/www/polezno-shared/releases/${releaseSha}.json`;
    const releaseManifest = JSON.parse(fs.readFileSync(releaseManifestPath, "utf8"));
    if (releaseManifest.commitSha !== releaseSha ||
        releaseManifest.buildStatus !== "PASS" ||
        releaseManifest.sourceSnapshot?.backupId !== backupId ||
        releaseManifest.sourceSnapshot?.productionSha !== previousSha ||
        releaseManifest.sourceSnapshot?.database !== "polezno_production") {
      throw new Error("Production import refused because the verified release backup manifest does not match.");
    }
  } else {
    throw new Error("Unknown owner photo import target.");
  }

  const assetsDirectory = path.resolve(
    String(args.get("--assets-dir") ?? path.join(root, "owner-content-private/ready/owner-requirements-20261213")),
  );
  const selectionPath = path.resolve(
    String(args.get("--selection") ?? path.join(root, "docs/owner-content/owner-requirements-20261213/photo-selection.json")),
  );
  const selection = JSON.parse(fs.readFileSync(selectionPath, "utf8"));
  const assetManifestPath = path.join(assetsDirectory, "asset-manifest.json");
  const assetManifest = JSON.parse(fs.readFileSync(assetManifestPath, "utf8"));
  if (!Array.isArray(selection.assets) || selection.assets.length !== 13 ||
      selection.assets.some((asset) => /babr|09221/i.test(`${asset.id} ${asset.originalFilename} ${asset.filename}`)) ||
      selection.authorization.rightsType !== "user_permission" ||
      !selection.authorization.evidence ||
      assetManifest.assets.length !== selection.assets.length) {
    throw new Error("Photo authorization or derivative manifest is incomplete.");
  }

  const assets = selection.assets.map((selected) => {
    const expectedPhotographer = selected.source === "irkutsk" ? "Илья Киселёв" : selected.source === "alena" ? "Анна Самойлова" : null;
    const source = selection.sources[selected.source];
    if (!expectedPhotographer || source?.photographer !== expectedPhotographer ||
        source?.sourceName !== "Фотография предоставлена Алёной Ямщиковой" ||
        selection.authorization.rightsType !== "user_permission" ||
        selection.authorization.license != null || !selection.authorization.evidence) {
      throw new Error(`Photo source, authorship, or rights metadata is invalid: ${selected.id}`);
    }
    const prepared = assetManifest.assets.find((entry) => entry.id === selected.id);
    if (!prepared || prepared.filename !== selected.filename || prepared.originalFilename !== selected.originalFilename ||
        !/^[0-9a-f]{64}$/.test(prepared.derivativeSha256 || "")) {
      throw new Error(`Missing or mismatched prepared image: ${selected.id}`);
    }
    if (!/^[a-z0-9-]+\.webp$/.test(selected.filename)) {
      throw new Error(`Unexpected optimized media filename for ${selected.id}.`);
    }
    const filePath = path.join(assetsDirectory, selected.filename);
    const bytes = fs.readFileSync(filePath);
    if (sha256(bytes) !== prepared.derivativeSha256) {
      throw new Error(`Derivative checksum mismatch: ${selected.filename}`);
    }
    return {
      ...selected,
      ...prepared,
      photographer: expectedPhotographer,
      sourceName: source.sourceName,
      rightsType: selection.authorization.rightsType,
      permissionConfirmed: true,
      licenseText: null,
      sourceReference: `customer-provided/${selected.source}/${selected.originalFilename}`,
      filePath,
      bytes,
    };
  });

  const { default: config } = await import("../payload.config.ts");
  const payload = await getPayload({ config });
  const apply = args.has("--apply");
  let transactionID = null;
  try {
    if (apply) {
      transactionID = await payload.db.beginTransaction();
      if (transactionID == null) {
        throw new Error("Payload database adapter did not start a transaction for the owner photo import.");
      }
    }
    const request = transactionID == null ? undefined : { transactionID };
    const requestOptions = request ? { req: request } : {};
    const mediaById = new Map();
    const plans = [];
    const mediaToId = new Map();

    for (const asset of assets) {
      const mediaMatches = await payload.find({
        collection: "media",
        where: { ownerMediaId: { equals: asset.id } },
        limit: 2,
        overrideAccess: true,
        ...requestOptions,
      });
      const photoMatches = await payload.find({
        collection: "photos",
        where: { slug: { equals: asset.id } },
        limit: 2,
        draft: true,
        overrideAccess: true,
        ...requestOptions,
      });
      if (mediaMatches.docs.length > 1 || photoMatches.docs.length > 1) {
        throw new Error(`Duplicate CMS identity for ${asset.id}; no records were changed.`);
      }

      const existingMedia = mediaMatches.docs[0];
      const filenameMatches = await payload.find({
        collection: "media",
        where: { filename: { equals: asset.filename } },
        limit: 2,
        overrideAccess: true,
        ...requestOptions,
      });
      if (filenameMatches.docs.some((media) => media.id !== existingMedia?.id)) {
        throw new Error(`Media filename is already owned by another record; preserving it: ${asset.filename}`);
      }
      if (existingMedia && (
        existingMedia.sourceReference !== `customer-provided/${asset.source}/${asset.originalFilename}` ||
        existingMedia.alt !== asset.alt ||
        existingMedia.caption !== asset.title ||
        existingMedia.visibility !== "public"
      )) {
        throw new Error(`Existing media has editorial changes; preserving it: ${asset.id}`);
      }
      const mediaId = existingMedia?.id ?? `new:${asset.id}`;
      mediaToId.set(asset.id, mediaId);
      if (existingMedia) mediaById.set(asset.id, existingMedia);

      const existingPhoto = photoMatches.docs[0];
      if (existingPhoto && !equalPhoto(existingPhoto, asset, existingMedia?.id)) {
        throw new Error(`Existing photo has editorial changes; preserving it: ${asset.id}`);
      }

      plans.push({
        id: asset.id,
        media: existingMedia ? "unchanged" : "create",
        photo: existingPhoto ? "unchanged" : "create",
        isHomeHero: asset.isHomeHero,
        author: asset.photographer,
      });
    }

    const existingHeroes = await payload.find({
      collection: "photos",
      where: { isHomeHero: { equals: true } },
      limit: 1000,
      overrideAccess: true,
      ...requestOptions,
    });
    const selectedHero = assets.find((asset) => asset.isHomeHero);
    if (!selectedHero || assets.filter((asset) => asset.isHomeHero).length !== 1) {
      throw new Error("The selection must contain exactly one city hero.");
    }
    const conflictingHeroes = existingHeroes.docs.filter((photo) => photo.slug !== selectedHero.id);
    if (target === "production" && conflictingHeroes.some((photo) => photo.slug !== "commons-irkutsk-uritsky-street-2025")) {
      throw new Error("Production has an unrecognized home-hero selection; preserving the CMS setting.");
    }

    const settings = await payload.findGlobal({ slug: "site-settings", depth: 1, overrideAccess: true, ...requestOptions });
    const authorAsset = assets.find((asset) => asset.authorPhoto === true);
    const currentAuthorPhoto = relationId(settings.authorPhoto);
    let authorPhotoAction = "unchanged";
    if (authorAsset && currentAuthorPhoto !== mediaToId.get(authorAsset.id)) {
      if (currentAuthorPhoto == null) {
        authorPhotoAction = "set";
      } else {
        const existingAuthor = await payload.find({
          collection: "media",
          where: { id: { equals: currentAuthorPhoto } },
          limit: 1,
          overrideAccess: true,
        });
        if (existingAuthor.docs[0]?.ownerMediaId === "owner-photo-055") {
          authorPhotoAction = "replace-previous-owner-portrait";
        } else {
          throw new Error("Site author portrait differs from the known previous owner image; preserving the CMS setting.");
        }
      }
    }

    if (apply) {
      const createdMedia = new Map(mediaById);
      for (const asset of assets) {
        let media = createdMedia.get(asset.id);
        if (!media) {
          media = await payload.create({
            collection: "media",
            data: {
              ownerMediaId: asset.id,
              sourceReference: `customer-provided/${asset.source}/${asset.originalFilename}`,
              alt: asset.alt,
              caption: asset.title,
              visibility: "public",
            },
            file: {
              data: asset.bytes,
              mimetype: "image/webp",
              name: asset.filename,
              size: asset.bytes.length,
            },
            overrideAccess: true,
            disableTransaction: true,
            ...requestOptions,
          });
          createdMedia.set(asset.id, media);
        }
        mediaToId.set(asset.id, media.id);
      }

      for (const asset of assets) {
        const photoMatches = await payload.find({
          collection: "photos",
          where: { slug: { equals: asset.id } },
          limit: 1,
          draft: true,
          overrideAccess: true,
          ...requestOptions,
        });
        if (photoMatches.docs[0]) continue;
        await payload.create({
          collection: "photos",
          data: {
            title: asset.title,
            slug: asset.id,
            status: "published",
            moderationStatus: "approved",
            image: mediaToId.get(asset.id),
            isHomeHero: asset.isHomeHero,
            description: asset.description,
            category: asset.category,
            photoType: asset.photoType,
            place: asset.place,
            authorName: asset.photographer,
            sourceName: asset.sourceName,
            rightsType: "user_permission",
            permissionConfirmed: true,
            imageAlt: asset.alt,
          },
          overrideAccess: true,
          disableTransaction: true,
          ...requestOptions,
        });
      }

      for (const hero of conflictingHeroes) {
        await payload.update({
          collection: "photos",
          id: hero.id,
          data: { isHomeHero: false },
          overrideAccess: true,
          disableTransaction: true,
          ...requestOptions,
        });
      }

      if (authorPhotoAction !== "unchanged" && authorAsset) {
        await payload.updateGlobal({
          slug: "site-settings",
          data: { authorPhoto: mediaToId.get(authorAsset.id) },
          overrideAccess: true,
          disableTransaction: true,
          ...requestOptions,
        });
      }
      await payload.db.commitTransaction(transactionID);
      transactionID = null;
    }

    console.log(`OWNER_MEDIA_IMPORT_RESULT=${JSON.stringify({
      mode: apply ? "apply" : "dry-run",
      target,
      database: actualDatabase,
      releaseSha: releaseSha ?? null,
      backupId: backupId ?? null,
      itemCount: plans.length,
      created: plans.filter((item) => item.media === "create" || item.photo === "create").length,
      existingHomeHeroes: existingHeroes.docs.length,
      heroWillBeReplaced: conflictingHeroes.length,
      authorPhotoAction,
      assets: plans,
    })}`);
  } catch (error) {
    if (transactionID != null) {
      try {
        await payload.db.rollbackTransaction(transactionID);
      } catch {
        // Preserve the import failure; the release guard will prevent activation.
      }
    }
    throw error;
  } finally {
    await payload.destroy();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Owner photo import failed.");
  process.exitCode = 1;
});
