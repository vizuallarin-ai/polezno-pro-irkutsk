import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const selectionPath = path.join(
  root,
  "docs/owner-content/owner-requirements-20261213/photo-selection.json",
);
const outputDirectory = path.join(
  root,
  "owner-content-private/ready/owner-requirements-20261213",
);
const selection = JSON.parse(await fs.readFile(selectionPath, "utf8"));

const sourceDirectories = {
  irkutsk:
    process.env.IRKPORTAL_CITY_PHOTO_DIR ||
    selection.sources.irkutsk.directory,
  alena:
    process.env.IRKPORTAL_ALENA_PHOTO_DIR || selection.sources.alena.directory,
};

const sha256 = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
const ready = [];

await fs.mkdir(outputDirectory, { recursive: true });

for (const asset of selection.assets) {
  const sourcePath = path.resolve(sourceDirectories[asset.source], asset.originalFilename);
  const allowedRoot = path.resolve(sourceDirectories[asset.source]) + path.sep;
  if (!sourcePath.startsWith(allowedRoot)) {
    throw new Error(`Source path escaped its approved folder: ${asset.id}`);
  }

  const original = await fs.readFile(sourcePath);
  const originalMetadata = await sharp(original).metadata();
  if (!originalMetadata.width || !originalMetadata.height) {
    throw new Error(`Source image is not readable: ${asset.originalFilename}`);
  }

  const optimized = await sharp(original)
    .rotate()
    .resize({ width: 1920, height: 1440, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  const outputPath = path.join(outputDirectory, asset.filename);

  try {
    const existing = await fs.readFile(outputPath);
    if (sha256(existing) !== sha256(optimized.data)) {
      throw new Error(`Existing derivative differs; preserving it: ${asset.filename}`);
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    await fs.writeFile(outputPath, optimized.data, { flag: "wx" });
  }

  ready.push({
    ...asset,
    photographer: selection.sources[asset.source].photographer,
    sourceName: selection.sources[asset.source].sourceName,
    rightsType: selection.authorization.rightsType,
    permissionConfirmed: true,
    licenseText: null,
    sourceReference: `customer-provided/${asset.source}/${asset.originalFilename}`,
    originalSha256: sha256(original),
    derivativeSha256: sha256(optimized.data),
    originalWidth: originalMetadata.width,
    originalHeight: originalMetadata.height,
    width: optimized.info.width,
    height: optimized.info.height,
    originalBytes: original.length,
    derivativeBytes: optimized.data.length,
    outputPath,
  });
}

await fs.writeFile(
  path.join(outputDirectory, "asset-manifest.json"),
  `${JSON.stringify({ version: selection.version, assets: ready }, null, 2)}\n`,
  "utf8",
);

console.log(
  JSON.stringify(
    {
      mode: "prepare",
      output: path.relative(root, outputDirectory),
      imageCount: ready.length,
      originalBytes: ready.reduce((sum, item) => sum + item.originalBytes, 0),
      derivativeBytes: ready.reduce((sum, item) => sum + item.derivativeBytes, 0),
      assets: ready.map(({ id, originalFilename, filename, photographer, width, height, originalBytes, derivativeBytes, originalSha256, derivativeSha256 }) => ({ id, originalFilename, filename, photographer, width, height, originalBytes, derivativeBytes, originalSha256, derivativeSha256 })),
    },
    null,
    2,
  ),
);
