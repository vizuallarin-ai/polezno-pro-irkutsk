import { createHash, randomUUID } from "node:crypto";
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
  "qa",
  "push",
  "deploy-preflight",
  "deploy-backup",
  "stage",
  "migration",
  "activate",
  "owner-photo-import",
  "acceptance",
]);

/** Hash package-lock content independent of Git archive checkout line endings. */
export function fingerprintLockfileBytes(contents) {
  const normalized = Buffer.from(contents).toString("utf8").replace(/\r\n/gu, "\n");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

export function nodeRuntimePath(executablePath, inheritedPath, delimiter = path.delimiter) {
  return [path.dirname(executablePath), inheritedPath].filter(Boolean).join(delimiter);
}

const BACKUP_ID_PATTERN = /^\d{8}T\d{6}Z$/;

export function isValidBackupId(backupId) {
  return typeof backupId === "string" && BACKUP_ID_PATTERN.test(backupId);
}

export function hasMigrationActions(report, { status, actions, expectedCount, expectedNames }) {
  return report?.status === status &&
    Array.isArray(report.migrations) &&
    report.migrations.length === expectedCount &&
    (expectedNames === undefined || (Array.isArray(expectedNames) && expectedNames.length === expectedCount && new Set(expectedNames).size === expectedCount)) &&
    report.migrations.every((migration, index) => migration &&
      (expectedNames === undefined || migration.name === expectedNames[index]) &&
      typeof migration.action === "string" &&
      actions.includes(migration.action));
}

export function migrationNeedsApply(report) {
  return Array.isArray(report?.migrations) && report.migrations.some((migration) => migration?.action === "apply");
}

const TRANSIENT_NETWORK_CODES = new Set([
  "ECONNRESET", "ETIMEDOUT", "EAI_AGAIN", "ENETUNREACH", "EHOSTUNREACH",
  "ECONNREFUSED", "EPIPE", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_SOCKET",
]);

function errorText(error) {
  return error instanceof Error ? error.message : String(error);
}

function isTransientNetworkFailure(error) {
  const seen = new Set();
  let current = error;
  while (current && !seen.has(current)) {
    seen.add(current);
    if (TRANSIENT_NETWORK_CODES.has(current.code)) return true;
    if (/(?:curl:\s*\((?:6|7|28|35|52|55|56)\)|socket hang up|fetch failed|network timeout|connection timed out)/i.test(errorText(current))) return true;
    current = current.cause;
  }
  return false;
}

function redactReleaseDiagnostic(value) {
  return String(value)
    .replace(/((?:postgres(?:ql)?|https?):\/\/[^:\s/@]+):[^@\s/]+@/gi, "$1:[REDACTED]@")
    .replace(/\b(DATABASE_URL|PAYLOAD_SECRET|SMTP_PASS|API_KEY)=\S+/gi, (_match, key) => `${key}=[REDACTED]`);
}

export class ReleasePipelineFailure extends Error {
  constructor({ step, cause, rollbackAttempted = false, rollbackError = null }) {
    const category = isTransientNetworkFailure(cause)
      ? "transient-network-failure"
      : step === "acceptance" ? "acceptance-failure" : "deployment-failure";
    const rollbackStatus = rollbackError ? "failed" : rollbackAttempted ? "confirmed" : "not-required";
    const primaryMessage = redactReleaseDiagnostic(errorText(cause));
    const rollbackMessage = rollbackError ? redactReleaseDiagnostic(errorText(rollbackError)) : null;
    super(`${category} at ${step}: ${primaryMessage}; rollback ${rollbackStatus}${rollbackMessage ? `: ${rollbackMessage}` : ""}`, { cause });
    this.name = "ReleasePipelineFailure";
    this.step = step;
    this.category = category;
    this.rollbackStatus = rollbackStatus;
    this.primaryError = cause;
    this.rollbackError = rollbackError;
  }
}

const SHA_PATTERN = /^[0-9a-f]{40}$/;
const CHECKSUM_PATTERN = /^[0-9a-f]{64}$/;
const EXCLUDED_SNAPSHOT_TABLES = new Set([
  "users",
  "users_rels",
  "users_sessions",
  "users_sessions_rels",
  "leads",
  "leads_rels",
  "owner_lead_inbox",
  "owner_push_subscriptions",
  "owner_push_deliveries",
  "crm_lead_assignments",
  "crm_lead_activity",
  "public_lead_intake",
  "fact_evidence",
  "fact_evidence_audit",
  "editor_tasks",
  "editor_task_audit",
  "payload_locked_documents",
  "payload_locked_documents_rels",
  "payload_preferences",
  "payload_preferences_rels",
  "payload_jobs",
  "payload_jobs_rels",
  "payload_jobs_log",
  "payload_jobs_log_rels",
]);

/** Optional, isolated pg_dump binary. Never relax the exact version or data fingerprint checks. */
export function localPgDumpCommand(value) {
  if (value === undefined || value === null || value === "") return "pg_dump";
  if (typeof value !== "string" || !/^\/[A-Za-z0-9._/-]+\/pg_dump$/u.test(value) ||
      value.split("/").some(part => part === "." || part === "..")) {
    throw new Error("Local pg_dump override must be a safe absolute path to pg_dump.");
  }
  return value;
}
/** V2 excludes only serial sequence DATA proven owned by the already-excluded
 * operational table columns. Both immutable e2 backups 20261225T112553Z and
 * 20261225T115345Z contained exactly these twelve OWNED BY declarations.
 * No wildcard or inferred prefix: a new sequence remains part of the fingerprint. */
export const SNAPSHOT_FINGERPRINT_VERSION = 2;
export const SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS = Object.freeze([
  ["crm_lead_activity_id_seq", "crm_lead_activity", "id"],
  ["editor_task_audit_id_seq", "editor_task_audit", "id"],
  ["editor_tasks_id_seq", "editor_tasks", "id"],
  ["fact_evidence_audit_id_seq", "fact_evidence_audit", "id"],
  ["fact_evidence_id_seq", "fact_evidence", "id"],
  ["leads_id_seq", "leads", "id"],
  ["owner_push_subscriptions_id_seq", "owner_push_subscriptions", "id"],
  ["payload_locked_documents_id_seq", "payload_locked_documents", "id"],
  ["payload_locked_documents_rels_id_seq", "payload_locked_documents_rels", "id"],
  ["payload_preferences_id_seq", "payload_preferences", "id"],
  ["payload_preferences_rels_id_seq", "payload_preferences_rels", "id"],
  ["users_id_seq", "users", "id"],
].map(Object.freeze));
export const SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256 = createHash("sha256")
  .update(JSON.stringify(SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS)).digest("hex");
// Exact pg_class/pg_depend ownership proof, not naming inference. LEFT JOIN
// exposes missing/unowned/colliding objects so callers reject rather than skip.
export const SNAPSHOT_SEQUENCE_OWNERSHIP_SQL = `
SELECT COALESCE(json_agg(json_build_object(
  'sequence', c.relname, 'kind', c.relkind, 'ownerSchema', tn.nspname,
  'ownerTable', t.relname, 'ownerColumn', a.attname,
  'ownerKind', t.relkind, 'dependency', d.deptype
) ORDER BY c.relname), '[]'::json)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
LEFT JOIN pg_catalog.pg_depend d ON d.classid='pg_class'::regclass
  AND d.objid=c.oid AND d.objsubid=0 AND d.refclassid='pg_class'::regclass
  AND d.refobjsubid>0 AND d.deptype IN ('a','i')
LEFT JOIN pg_catalog.pg_class t ON t.oid=d.refobjid
LEFT JOIN pg_catalog.pg_namespace tn ON tn.oid=t.relnamespace
LEFT JOIN pg_catalog.pg_attribute a ON a.attrelid=t.oid
  AND a.attnum=d.refobjsubid AND NOT a.attisdropped
WHERE n.nspname='public' AND c.relname IN (${SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS.map(([seq])=>"'"+seq+"'").join(",")});
`;
export function validateSnapshotSequenceOwnership(rows) {
  if (!Array.isArray(rows) || rows.length!==SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS.length ||
      new Set(rows.map(row=>row?.sequence)).size!==rows.length) {
    throw new Error("Snapshot sequence ownership inventory is incomplete or ambiguous.");
  }
  for (const [sequence,table,column] of SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS) {
    const row=rows.find(entry=>entry?.sequence===sequence);
    if (!EXCLUDED_SNAPSHOT_TABLES.has(table) || !row || row.kind!=="S" ||
        row.ownerSchema!=="public" || row.ownerTable!==table || row.ownerColumn!==column ||
        row.ownerKind!=="r" || row.dependency!=="a") {
      throw new Error("Snapshot sequence ownership proof failed for "+sequence+".");
    }
  }
  return SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256;
}
export function hasSnapshotFingerprintContract(snapshot) {
  return snapshot?.fingerprintVersion===SNAPSHOT_FINGERPRINT_VERSION &&
    snapshot.sequenceOwnershipSha256===SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256;
}
export function snapshotDataDumpArgs(database, ownershipRows) {
  if (typeof database !== "string" || !/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error("Snapshot fingerprint requires a safe database identifier.");
  }
  validateSnapshotSequenceOwnership(ownershipRows);
  return [
    "--data-only",
    "--no-owner",
    "--no-privileges",
    "--no-comments",
    // This dump is hashed, never executed. Fix pg_dump's otherwise random
    // psql restrict key so identical snapshots produce identical fingerprints.
    "--restrict-key=IrkportalFingerprintV2",
    ...[...EXCLUDED_SNAPSHOT_TABLES].map((table) => `--exclude-table-data=public.${table}`),
    ...SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS.map(([sequence]) => `--exclude-table-data=public.${sequence}`),
    "--dbname",
    database,
  ];
}

export function snapshotsHaveCompatibleContent(sourceSnapshot, currentSnapshot) {
  const isValidFingerprint = (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
  const pgDumpVersion = (value) => typeof value === "string"
    ? value.match(/^pg_dump \(PostgreSQL\) ([0-9]+(?:\.[0-9]+){1,2})(?: .+)?$/)?.[1]
    : undefined;
  return hasSnapshotFingerprintContract(sourceSnapshot) && hasSnapshotFingerprintContract(currentSnapshot) &&
    isValidFingerprint(sourceSnapshot?.dataFingerprint) &&
    isValidFingerprint(currentSnapshot?.dataFingerprint) &&
    Boolean(pgDumpVersion(sourceSnapshot?.pgDumpVersion)) &&
    pgDumpVersion(sourceSnapshot?.pgDumpVersion) === pgDumpVersion(currentSnapshot?.pgDumpVersion) &&
    sourceSnapshot.dataFingerprint === currentSnapshot.dataFingerprint;
}

export function canReuseNodeRuntime({
  runtimeExists,
  runtimeIsSymlink,
  runtimeIsDirectory,
  runtimeHasExecutable,
  installedVersion,
  expectedVersion,
  installedFingerprint,
  expectedFingerprint,
}) {
  return runtimeExists === true && runtimeIsSymlink === false && runtimeIsDirectory === true &&
    runtimeHasExecutable === true && typeof expectedVersion === "string" && expectedVersion.length > 0 &&
    installedVersion === expectedVersion && /^[0-9a-f]{64}$/.test(expectedFingerprint || "") &&
    installedFingerprint === expectedFingerprint;
}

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

export function calculateMinimumStageFreeBytes({
  artifactExpandedBytes,
  runtimeBytes,
  ownerMediaExpandedBytes = 0,
  transferBytes = 0,
  includeRuntime = true,
}) {
  if (
    !Number.isSafeInteger(artifactExpandedBytes) || artifactExpandedBytes < 1 ||
    !Number.isSafeInteger(runtimeBytes) || runtimeBytes < 1 ||
    !Number.isSafeInteger(ownerMediaExpandedBytes) || ownerMediaExpandedBytes < 0 ||
    !Number.isSafeInteger(transferBytes) || transferBytes < 0
  ) {
    throw new Error("Release staging space requires a valid expanded artifact size, runtime size, owner-media size, and transfer size.");
  }
  return artifactExpandedBytes + (includeRuntime ? runtimeBytes : 0) + ownerMediaExpandedBytes + transferBytes + 1610612736;
}

export function validateReleaseTransferSpace({ freeBytes, requiredBytes }) {
  if (!Number.isSafeInteger(freeBytes) || freeBytes < 0 || !Number.isSafeInteger(requiredBytes) || requiredBytes < 1) {
    throw new Error("Release transfer storage preflight could not verify free and required bytes.");
  }
  if (freeBytes < requiredBytes) {
    throw new Error(`Release transfer requires ${requiredBytes} free bytes before upload; found ${freeBytes}.`);
  }
  return true;
}

const SHA256_PATTERN = /^[0-9a-f]{64}$/;

export function planVerifiedReleaseTransfer({
  localBytes,
  localSha256,
  remoteExists,
  remoteBytes = 0,
  remoteSha256 = null,
  remotePrefixSha256 = null,
  localPrefixSha256 = null,
}) {
  if (!Number.isSafeInteger(localBytes) || localBytes < 1 || !SHA256_PATTERN.test(localSha256 || "")) {
    throw new Error("Release transfer source is missing a valid size or SHA-256.");
  }
  if (!remoteExists) return { action: "upload", offset: 0 };
  if (!Number.isSafeInteger(remoteBytes) || remoteBytes < 0 || remoteBytes > localBytes) {
    throw new Error("Existing remote release transfer has an invalid size; preserving it and refusing overwrite.");
  }
  if (remoteBytes === localBytes && remoteSha256 === localSha256) {
    return { action: "reuse", offset: localBytes };
  }
  if (
    remoteBytes < localBytes &&
    SHA256_PATTERN.test(remotePrefixSha256 || "") &&
    remotePrefixSha256 === localPrefixSha256
  ) {
    return { action: "resume", offset: remoteBytes };
  }
  throw new Error("Existing remote release transfer is not an exact artifact or matching prefix; preserving it and refusing overwrite.");
}

export function planReleaseArchiveTransfer({ localBytes, localSha256, remoteFinal, remotePartial, localPrefixSha256 }) {
  if (remoteFinal?.exists && remotePartial?.exists) {
    throw new Error("Both final and partial remote release archives exist; preserving both and refusing ambiguity.");
  }
  if (remoteFinal?.exists) {
    return {
      ...planVerifiedReleaseTransfer({
        localBytes,
        localSha256,
        remoteExists: true,
        remoteBytes: remoteFinal.bytes,
        remoteSha256: remoteFinal.sha256,
      }),
      target: "final",
    };
  }
  if (remotePartial?.exists) {
    return {
      ...planVerifiedReleaseTransfer({
        localBytes,
        localSha256,
        remoteExists: true,
        remoteBytes: remotePartial.bytes,
        remoteSha256: remotePartial.sha256,
        remotePrefixSha256: remotePartial.sha256,
        localPrefixSha256,
      }),
      target: "partial",
    };
  }
  return { action: "upload", offset: 0, target: "partial" };
}

export function shouldIncludeOwnerMediaImport({ requested, manifestHasOwnerMedia }) {
  if (!requested) return false;
  if (!manifestHasOwnerMedia) {
    throw new Error("Owner media import was requested, but the verified artifact has no owner media package.");
  }
  return true;
}

export function isValidWindowsSshKeyPath(value) {
  return typeof value === "string" && /^[A-Za-z]:[\\/][^\r\n]+$/.test(value.trim());
}

export async function waitForHealthyRelease(expectedSha, probe, {
  timeoutMs = 30_000,
  intervalMs = 1_000,
  now = Date.now,
  sleep = (durationMs) => new Promise((resolve) => setTimeout(resolve, durationMs)),
} = {}) {
  if (!/^[0-9a-f]{40}$/.test(expectedSha || "") || typeof probe !== "function") {
    throw new Error("Release health polling requires a full SHA and a probe function.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new Error("Release health polling requires positive timeout and interval values.");
  }

  const deadline = now() + timeoutMs;
  let attempts = 0;
  while (now() <= deadline) {
    attempts += 1;
    try {
      const health = await probe();
      if (
        health?.commitSha === expectedSha && health?.status === "ok" &&
        health?.database === "up" && health?.app === "up"
      ) {
        return { healthy: true, attempts };
      }
    } catch {}

    const remaining = deadline - now();
    if (remaining <= 0) break;
    await sleep(Math.min(intervalMs, remaining));
  }
  return { healthy: false, attempts };
}

export function acquireExclusiveReleaseLock(lockPath, targetSha, releaseId = null) {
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
    writeFileSync(descriptor, `${JSON.stringify({ token, targetSha, releaseId, pid: process.pid, startedAt: new Date().toISOString() })}\n`, "utf8");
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
  lockAt = steps?.[0]?.name ?? null,
  releaseId = randomUUID(),
  targetSha = null,
  now = Date.now,
}) {
  assertReleaseStepOrder(steps);
  if (lockAt !== null && !steps.some((step) => step.name === lockAt)) {
    throw new Error(`Release lock boundary ${lockAt} is not present in the step sequence.`);
  }

  let releaseLockHandle = null;
  let lockAcquired = false;
  let activated = false;
  const completed = [];
  let activeStep = "pipeline";
  let pipelineFailure = null;
  try {
    for (const step of steps) {
      activeStep = step.name;
      const stepStartedAt = now();
      onStep(step.name, "started", { releaseId, targetSha, startedAtMs: stepStartedAt, durationMs: 0 });
      if (step.name === lockAt) {
        try {
          releaseLockHandle = await acquireLock();
          if (!releaseLockHandle) throw new Error("Another release is already running; activation lock was not acquired.");
          lockAcquired = true;
        } catch (error) {
          const completedAt = now();
          onStep(step.name, "failed", { releaseId, targetSha, startedAtMs: stepStartedAt, completedAtMs: completedAt, durationMs: Math.max(0, completedAt - stepStartedAt) });
          throw error;
        }
      }
      if (step.name === "activate") activated = true;
      let result;
      try {
        result = await step.run();
      } catch (error) {
        const completedAt = now();
        onStep(step.name, "failed", { releaseId, targetSha, startedAtMs: stepStartedAt, completedAtMs: completedAt, durationMs: Math.max(0, completedAt - stepStartedAt) });
        throw error;
      }
      completed.push(step.name);
      const completedAt = now();
      onStep(step.name, "complete", { releaseId, targetSha, startedAtMs: stepStartedAt, completedAtMs: completedAt, durationMs: Math.max(0, completedAt - stepStartedAt) });
      if (["preflight", "deploy-preflight"].includes(step.name) && result?.alreadyActive) {
        return { status: "already-active", completed };
      }
    }
    return { status: "complete", completed, releaseId, targetSha };
  } catch (error) {
    let rollbackError = null;
    if (activated) {
      try {
        await rollback({ failedStep: activeStep, cause: error });
      } catch (errorDuringRollback) { rollbackError = errorDuringRollback; }
    }
    pipelineFailure = new ReleasePipelineFailure({ step: activeStep, cause: error, rollbackAttempted: activated, rollbackError });
    pipelineFailure.releaseId = releaseId;
    pipelineFailure.targetSha = targetSha;
    throw pipelineFailure;
  } finally {
    if (lockAcquired) {
      try {
        await releaseLock(releaseLockHandle);
      } catch (lockError) {
        if (pipelineFailure) {
          pipelineFailure.lockReleaseError = lockError;
          pipelineFailure.message += `; release lock cleanup failed: ${redactReleaseDiagnostic(errorText(lockError))}`;
        } else {
          throw new Error(`Release lock cleanup failed after ${activeStep}: ${redactReleaseDiagnostic(errorText(lockError))}`, { cause: lockError });
        }
      }
    }
  }
}

// Retry only thrown transient transport errors on read-only HTTP probes.
// A returned HTTP response (including 4xx/5xx) is never treated as success here;
// callers still apply the original status, identity and content acceptance gates.
export async function fetchReleaseProbe(url, options = {}, {
  fetchImpl = globalThis.fetch,
  sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  attempts = 4,
  timeoutMs = 20000,
} = {}) {
  if (!["GET", "HEAD"].includes((options.method || "GET").toUpperCase())) {
    throw new Error("Release probes must be read-only.");
  }
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
      return await fetchImpl(url, { ...options, signal });
    } catch (error) {
      const transient = error instanceof TypeError || error?.name === "TimeoutError";
      if (!transient || options.signal?.aborted || attempt === attempts) throw error;
      await sleep(1000 * (2 ** (attempt - 1)));
    }
  }
  throw new Error("Release probe exhausted its attempts.");
}
