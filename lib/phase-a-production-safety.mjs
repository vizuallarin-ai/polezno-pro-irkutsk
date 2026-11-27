import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const BACKUP_DIR = "/var/backups/polezno";
const ID_PATTERN = /^\d{8}T\d{6}Z$/;
const SHA_PATTERN = /^[0-9a-f]{40}$/;

function fail(message) { throw new Error(message); }

function verifyChecksum(filePath, checksumPath) {
  const expected = fs.readFileSync(checksumPath, "utf8").trim().split(/\s+/)[0];
  const actual = crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
  if (!/^[0-9a-f]{64}$/.test(expected) || expected !== actual) fail(`Production backup checksum mismatch: ${path.basename(filePath)}.`);
}

function verifyReadable(command, args, label) {
  const result = spawnSync(command, args, { encoding: "utf8", stdio: "ignore" });
  if (result.status !== 0) fail(`Production backup is not readable: ${label}.`);
}

export function assertProductionTarget({ root, expectedDatabase, expectedHostname, expectedSha, backupId, databaseName }) {
  if (databaseName !== "polezno_production" || expectedDatabase !== databaseName || expectedHostname !== "cv8301755.novalocal" || os.hostname() !== expectedHostname) {
    fail("Production hostname/database guard failed.");
  }
  if (!SHA_PATTERN.test(expectedSha || "")) fail("Production operation requires a full --expected-sha.");
  const identityPath = path.join(root, ".next", "release-identity.json");
  if (!fs.existsSync(identityPath) || JSON.parse(fs.readFileSync(identityPath, "utf8")).commitSha !== expectedSha) {
    fail("Production target SHA does not match the built application identity.");
  }
  if (!ID_PATTERN.test(backupId || "")) fail("Production operation requires a fresh backup ID in UTC timestamp form.");
  const dbDump = path.join(BACKUP_DIR, `polezno_${backupId}.dump`);
  const dbChecksum = `${dbDump}.sha256`;
  const media = path.join(BACKUP_DIR, `polezno_media_${backupId}.tar.gz`);
  const mediaChecksum = `${media}.sha256`;
  const metadataPath = path.join(BACKUP_DIR, `phase-a-release-metadata-${backupId}.json`);
  for (const file of [dbDump, dbChecksum, media, mediaChecksum, metadataPath]) if (!fs.existsSync(file)) fail(`Fresh production backup artifact is missing: ${path.basename(file)}.`);
  verifyChecksum(dbDump, dbChecksum);
  verifyChecksum(media, mediaChecksum);
  verifyReadable("pg_restore", ["-l", dbDump], path.basename(dbDump));
  verifyReadable("tar", ["-tzf", media], path.basename(media));
  const metadata = JSON.parse(fs.readFileSync(metadataPath, "utf8"));
  const createdAt = Date.parse(metadata.createdAt);
  const requiredCounts = ["users", "leads", "excursions", "media"];
  const countsValid = metadata.baselineCounts && requiredCounts.every((key) => Number.isSafeInteger(Number(metadata.baselineCounts[key])) && Number(metadata.baselineCounts[key]) >= 0);
  if (metadata.backupId !== backupId || metadata.server !== expectedHostname || metadata.database !== "polezno_production" || metadata.mediaPath !== "/var/www/polezno-shared/media" || !SHA_PATTERN.test(metadata.previousProductionSha || "") || metadata.previousProductionSha === expectedSha || metadata.targetReleaseSha !== expectedSha || !Number.isFinite(createdAt) || createdAt > Date.now() || Date.now() - createdAt > 24 * 60 * 60 * 1000 || !countsValid) {
    fail("Production backup metadata is stale or inconsistent with this release.");
  }
  return metadata;
}
