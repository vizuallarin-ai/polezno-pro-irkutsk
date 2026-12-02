import { randomUUID } from "node:crypto";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

export const RELEASE_STEP_ORDER = Object.freeze([
  "preflight",
  "backup",
  "restore",
  "build",
  "artifact",
  "push",
  "stage",
  "activate",
  "acceptance",
]);

const SHA_PATTERN = /^[0-9a-f]{40}$/;
const CHECKSUM_PATTERN = /^[0-9a-f]{64}$/;
const EXCLUDED_SNAPSHOT_TABLES = new Set([
  "users",
  "users_rels",
  "users_sessions",
  "users_sessions_rels",
  "leads",
  "leads_rels",
  "payload_locked_documents",
  "payload_locked_documents_rels",
  "payload_preferences",
  "payload_preferences_rels",
  "payload_jobs",
  "payload_jobs_rels",
  "payload_jobs_log",
  "payload_jobs_log_rels",
]);

export function shouldExcludeSnapshotTableData(tableName) {
  return EXCLUDED_SNAPSHOT_TABLES.has(tableName);
}

export function validateReleaseArtifact({
  expectedSha,
  identity,
  expectedChecksum,
  actualChecksum,
}) {
  if (!SHA_PATTERN.test(expectedSha || "")) {
    throw new Error("Release target must be a full lowercase 40-character SHA.");
  }
  if (!identity || identity.commitSha !== expectedSha || identity.worktreeDirty !== false) {
    throw new Error("Release artifact identity does not match the clean target commit.");
  }
  if (!CHECKSUM_PATTERN.test(expectedChecksum || "") || expectedChecksum !== actualChecksum) {
    throw new Error("Release artifact checksum is missing or does not match.");
  }
  return true;
}

export function validateBackupMetadata({
  backup,
  expectedId,
  targetSha,
  currentSha,
  expectedHost,
  expectedDatabase,
}) {
  if (!backup || backup.backupId !== expectedId) {
    throw new Error("The required release backup is missing or has the wrong identity.");
  }
  if (
    backup.server !== expectedHost ||
    backup.database !== expectedDatabase ||
    backup.targetReleaseSha !== targetSha ||
    backup.previousProductionSha !== currentSha
  ) {
    throw new Error("Release backup metadata does not match the production target.");
  }
  return true;
}

export function isAlreadyActive(currentSha, targetSha) {
  return SHA_PATTERN.test(targetSha || "") && currentSha === targetSha;
}

export function isExpectedProductionProcess({ comm, cwd }) {
  return typeof comm === "string" && comm.startsWith("next-server") && cwd === "/var/www/polezno";
}

export function validateBuildDiskSpace({ volumes, requiredFreeBytes }) {
  if (!Array.isArray(volumes) || !requiredFreeBytes || typeof requiredFreeBytes !== "object") {
    throw new Error("Build disk-space preflight requires volume and threshold data.");
  }

  for (const drive of ["C:", "D:"]) {
    const volume = volumes.find((candidate) => candidate.drive === drive);
    const required = requiredFreeBytes[drive];
    if (!volume || !Number.isSafeInteger(volume.freeBytes) || !Number.isSafeInteger(required) || required < 1) {
      throw new Error(`Build disk-space preflight could not verify ${drive}.`);
    }
    if (volume.freeBytes < required) {
      throw new Error(`Build disk-space preflight requires at least ${required} free bytes on ${drive}; found ${volume.freeBytes}.`);
    }
  }

  return true;
}

export function calculateMinimumStageFreeBytes({ artifactExpandedBytes, runtimeBytes }) {
  if (
    !Number.isSafeInteger(artifactExpandedBytes) || artifactExpandedBytes < 1 ||
    !Number.isSafeInteger(runtimeBytes) || runtimeBytes < 1
  ) {
    throw new Error("Release staging space requires valid expanded artifact and runtime sizes.");
  }
  // The compressed artifact and runtime archives have already been uploaded when this check runs.
  return artifactExpandedBytes + runtimeBytes + 1610612736;
}

export function acquireExclusiveReleaseLock(lockPath, targetSha) {
  mkdirSync(path.dirname(lockPath), { recursive: true });
  const token = randomUUID();
  let descriptor;
  try {
    descriptor = openSync(lockPath, "wx", 0o600);
  } catch (error) {
    if (error?.code === "EEXIST") return null;
    throw error;
  }
  try {
    writeFileSync(descriptor, `${JSON.stringify({ token, targetSha, pid: process.pid })}\n`, "utf8");
    closeSync(descriptor);
    return { lockPath, token };
  } catch (error) {
    closeSync(descriptor);
    unlinkSync(lockPath);
    throw error;
  }
}

export function releaseExclusiveReleaseLock(handle) {
  if (!handle || !existsSync(handle.lockPath)) return false;
  try {
    const lock = JSON.parse(readFileSync(handle.lockPath, "utf8"));
    if (lock.token !== handle.token) return false;
    unlinkSync(handle.lockPath);
    return true;
  } catch {
    return false;
  }
}

export function assertReleaseStepOrder(steps) {
  let previousIndex = -1;
  const seen = new Set();
  for (const step of steps) {
    const index = RELEASE_STEP_ORDER.indexOf(step.name);
    if (index < 0 || seen.has(step.name) || index <= previousIndex) {
      throw new Error("Release steps are unknown, duplicated, or out of order.");
    }
    seen.add(step.name);
    previousIndex = index;
  }
  return true;
}

export async function executeReleasePipeline({
  steps,
  acquireLock,
  releaseLock,
  rollback,
  onStep = () => {},
}) {
  assertReleaseStepOrder(steps);
  const releaseLockHandle = await acquireLock();
  if (!releaseLockHandle) throw new Error("Another release is already running.");

  let activated = false;
  const completed = [];
  try {
    for (const step of steps) {
      onStep(step.name, "started");
      const result = await step.run();
      completed.push(step.name);
      if (step.name === "activate") activated = true;
      onStep(step.name, "complete");
      if (step.name === "preflight" && result?.alreadyActive) {
        return { status: "already-active", completed };
      }
    }
    return { status: "complete", completed };
  } catch (error) {
    if (activated) {
      try {
        await rollback({ failedStep: completed.at(-1), cause: error });
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          "Release failed after activation and automatic rollback was not confirmed.",
        );
      }
    }
    throw error;
  } finally {
    await releaseLock(releaseLockHandle);
  }
}
