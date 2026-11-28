/** Download verified Wikimedia Commons derivatives and prepare local WebP assets. */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const contentRoot = path.resolve("docs/owner-content/licensed-city-media");
const manifestPath = path.join(contentRoot, "manifest.json");
const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));

function expectedLicense(photo) {
  const license = photo.license || manifest.license;
  if (license === "CC BY 4.0") return ["cc by 4.0", "cc-by-4.0"];
  if (license === "CC BY-SA 4.0") return ["cc by-sa 4.0", "cc-by-sa-4.0"];
  if (license === "CC BY 2.0") return ["cc by 2.0", "cc-by-2.0"];
  if (license === "Public domain") return ["public domain", "pd-"];
  throw new Error(`Unreviewed license for ${photo.id}: ${license}`);
}

async function verifyLicense(photo) {
  const sourcePage = new URL(photo.sourcePage);
  const fileTitle = decodeURIComponent(sourcePage.pathname.split("/wiki/")[1] || "");
  if (!fileTitle.startsWith("File:")) throw new Error(`Invalid Commons file page: ${photo.sourcePage}`);
  const api = new URL("https://commons.wikimedia.org/w/api.php");
  api.search = new URLSearchParams({
    action: "query", format: "json", prop: "imageinfo", iiprop: "extmetadata", titles: fileTitle,
  }).toString();
  const response = await fetch(api, { headers: { "User-Agent": "IrkutskPassportPreview/1.0 (licensed media verification)" } });
  if (!response.ok) throw new Error(`Commons metadata request failed for ${photo.id}: ${response.status}`);
  const data = await response.json();
  const page = Object.values(data.query?.pages || {})[0];
  const metadata = page?.imageinfo?.[0]?.extmetadata;
  const actual = String(metadata?.LicenseShortName?.value || metadata?.License?.value || "").toLowerCase();
  const description = String(metadata?.License?.value || "").toLowerCase();
  if (!expectedLicense(photo).some((candidate) => actual.includes(candidate) || description.includes(candidate))) {
    throw new Error(`License mismatch for ${photo.id}: manifest=${photo.license || manifest.license}; Commons=${actual || "missing"}`);
  }
}

for (const photo of manifest.photos) {
  await verifyLicense(photo);
  const outputPath = path.join(contentRoot, photo.filename);
  try {
    const bytes = await fs.readFile(outputPath);
    const hash = crypto.createHash("sha256").update(bytes).digest("hex");
    if (photo.sha256 && photo.sha256 !== "PENDING" && hash !== photo.sha256) throw new Error(`Existing media checksum mismatch: ${photo.filename}`);
    photo.sha256 = hash;
    console.log(`VERIFIED ${photo.id} ${hash}`);
    continue;
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const response = await fetch(photo.sourceImage, { headers: { "User-Agent": "IrkutskPassportPreview/1.0 (licensed media download)" } });
  if (!response.ok) throw new Error(`Image download failed for ${photo.id}: ${response.status}`);
  const source = Buffer.from(await response.arrayBuffer());
  if (source.length > 25 * 1024 * 1024) throw new Error(`Image exceeds the 25MB safety limit: ${photo.id}`);
  const sourceHash = crypto.createHash("sha256").update(source).digest("hex");
  if (photo.sourceSha256 && sourceHash !== photo.sourceSha256) throw new Error(`Original source checksum mismatch: ${photo.id}`);
  const processing = photo.processing || { width: 1920, height: 1280, quality: 83 };
  let pipeline = sharp(source).rotate();
  if (processing.saturation || processing.brightness) {
    pipeline = pipeline.modulate({
      ...(processing.saturation ? { saturation: processing.saturation } : {}),
      ...(processing.brightness ? { brightness: processing.brightness } : {}),
    });
  }
  const webp = await pipeline
    .resize({ width: processing.width, height: processing.height, fit: "inside", withoutEnlargement: true })
    .webp({ quality: processing.quality, ...(processing.smartSubsample ? { smartSubsample: true } : {}) })
    .toBuffer();
  await fs.writeFile(outputPath, webp, { flag: "wx" });
  photo.sha256 = crypto.createHash("sha256").update(webp).digest("hex");
  console.log(`PREPARED ${photo.id} ${webp.length} bytes ${photo.sha256}`);
}

manifest.modification = "Wikimedia Commons source metadata and derivatives are verified before use. Processing settings and changes are recorded per image; attribution and license are retained in the manifest and Payload photo records.";
await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`MANIFEST_UPDATED ${manifest.photos.length} media records`);
