import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import {
  executeReleasePipeline,
  hasMigrationActions,
  ReleasePipelineFailure,
  assertReleaseStepOrder,
  acquireExclusiveReleaseLock,
  isAlreadyActive,
  isValidBackupId,
  isExpectedProductionProcess,
  releaseExclusiveReleaseLock,
  shouldExcludeSnapshotTableData,
  validateBuildDiskSpace,
  validateBackupMetadata,
  calculateMinimumStageFreeBytes,
  planReleaseArchiveTransfer,
  shouldIncludeOwnerMediaImport,
  migrationNeedsApply,
  isValidWindowsSshKeyPath,
  snapshotDataDumpArgs,
  SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS,
  SNAPSHOT_FINGERPRINT_VERSION,
  SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256,
  validateSnapshotSequenceOwnership,
  hasSnapshotFingerprintContract,
  localPgDumpCommand,
  fetchReleaseProbe,
  snapshotsHaveCompatibleContent,
  canReuseNodeRuntime,
  validateReleaseTransferSpace,
  waitForHealthyRelease,
  nodeRuntimePath,
  fingerprintLockfileBytes,
  validateReleaseArtifact,
} from "../lib/external-release-pipeline.mjs";
import { EXPECTED_RELEASE_MIGRATIONS } from "../lib/release-isolated-schema.mjs";
import { partitionReleaseCleanupTargets } from "../lib/release-retention.mjs";
import { containsVisibleText, hasImageWithAlt, hasReviewedOwnerPhotoCredits, resolveOwnerPhotoPhotographer } from "../lib/owner-photo-acceptance.mjs";

const sha = "a".repeat(40);
const previousSha = "b".repeat(40);
const checksum = "c".repeat(64);
const ownershipFixture=()=>SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS.map(([sequence,ownerTable,ownerColumn])=>({sequence,kind:"S",ownerSchema:"public",ownerTable,ownerColumn,ownerKind:"r",dependency:"a"}));
const fingerprintContract={fingerprintVersion:SNAPSHOT_FINGERPRINT_VERSION,sequenceOwnershipSha256:SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256};

test("owner photo acceptance reads visible bylines across React text separators", () => {
  const sources = {
    irkutsk: { photographer: "Илья Киселёв" },
    alena: { photographer: "Анна Самойлова" },
  };
  const html = '<p>Автор: <!-- -->Илья Киселёв</p><p>Автор: <!-- -->Анна Самойлова</p>';
  assert.equal(hasReviewedOwnerPhotoCredits(html, sources), true);
  assert.equal(hasReviewedOwnerPhotoCredits('<p>Автор: Илья Киселёв</p>', sources), false);
});

test("owner photo acceptance accepts the actual compact visible photo badge, not a closed dialog", () => {
  const sources = { owner: { photographer: "Илья Киселёв" } };
  const badge = '<span class="photo-credit-badge ">Фото: Илья Киселёв</span>';
  assert.ok(hasReviewedOwnerPhotoCredits(badge, sources));
  assert.equal(hasReviewedOwnerPhotoCredits('<dialog>' + badge + '</dialog>', sources), false);
  assert.equal(hasReviewedOwnerPhotoCredits('<span>Фото: Илья Киселёв</span>', sources), false);
});

test("owner photo detail attribution resolves from reviewed source metadata", () => {
  assert.equal(
    resolveOwnerPhotoPhotographer({ id: "photo-1", source: "alena" }, {
      alena: { photographer: "Анна Самойлова" },
    }),
    "Анна Самойлова",
  );
  assert.throws(() => resolveOwnerPhotoPhotographer({ id: "photo-2", source: "unknown" }, {}), /source metadata is missing/);
});

test("owner photo acceptance matches visible copy across editorial non-breaking spaces", () => {
  const html = '<h1>Ангара&nbsp;и&#8239;городская набережная</h1><h2>Иркутский мост&nbsp;над Ангарой и панорама города</h2><p>Автор: Илья Киселёв</p>';
  assert.equal(containsVisibleText(html, "Ангара и городская набережная"), true);
  assert.equal(containsVisibleText(html, "Иркутский мост над Ангарой и панорама города"), true);
  assert.equal(containsVisibleText(html, "Илья Киселёв"), true);
  assert.equal(containsVisibleText('<script>"Ангара и городская набережная"</script>', "Ангара и городская набережная"), false);
});

test("homepage owner-photo acceptance validates the rendered image alt, not unrelated hidden or visible copy", () => {
  const home = '<figure><img src="/_next/image?url=%2Fapi%2Fmedia%2Ffile%2Fhero.webp" alt="Иркутский мост над Ангарой и&nbsp;панорама города"></figure>';
  assert.equal(hasImageWithAlt(home, "Иркутский мост над Ангарой и панорама города"), true);
  assert.equal(hasImageWithAlt('<img alt="Иркутский мост над Ангарой и панорама города">', "Иркутский мост над Ангарой и панорама города"), false);
  assert.equal(hasImageWithAlt('<script>alt="Иркутский мост над Ангарой и панорама города"</script>', "Иркутский мост над Ангарой и панорама города"), false);
});

test("rollback health polling tolerates delayed readiness and has a bounded timeout", async () => {
  const sha = "d".repeat(40);
  let now = 0;
  let attempts = 0;
  const options = { timeoutMs: 2_500, intervalMs: 1_000, now: () => now, sleep: async (durationMs) => { now += durationMs; } };

  const delayed = await waitForHealthyRelease(sha, () => {
    attempts += 1;
    if (attempts < 3) throw new Error("app is still starting");
    return { commitSha: sha, status: "ok", database: "up", app: "up" };
  }, options);
  assert.deepEqual(delayed, { healthy: true, attempts: 3 });

  now = 0;
  attempts = 0;
  const timedOut = await waitForHealthyRelease(sha, () => {
    attempts += 1;
    return { commitSha: "e".repeat(40), status: "ok", database: "up", app: "up" };
  }, options);
  assert.equal(timedOut.healthy, false);
  assert.equal(timedOut.attempts, 4);
  assert.equal(now, 2_500);
});

test("release pruning resolves npm and its node interpreter from the Linux runtime first", () => {
  assert.equal(
    nodeRuntimePath("/opt/node-22.23.5/bin/node", "/mnt/c/Windows/system32:/usr/bin", ":"),
    "/opt/node-22.23.5/bin:/mnt/c/Windows/system32:/usr/bin",
  );
});

test("lockfile fingerprint is stable across Git archive CRLF conversion", () => {
  const lf = Buffer.from('{"name":"irkportal"}\n', "utf8");
  const crlf = Buffer.from('{"name":"irkportal"}\r\n', "utf8");
  assert.equal(fingerprintLockfileBytes(lf), fingerprintLockfileBytes(crlf));
});

test("installed Node runtime is reused only when type, executable, version and fingerprint all match", () => {
  const expectedFingerprint = "d".repeat(64);
  const validRuntime = {
    runtimeExists: true,
    runtimeIsSymlink: false,
    runtimeIsDirectory: true,
    runtimeHasExecutable: true,
    installedVersion: "v22.23.5",
    expectedVersion: "v22.23.5",
    installedFingerprint: expectedFingerprint,
    expectedFingerprint,
  };
  assert.equal(canReuseNodeRuntime(validRuntime), true);
  for (const mismatch of [
    { runtimeExists: false },
    { runtimeIsSymlink: true },
    { runtimeIsDirectory: false },
    { runtimeHasExecutable: false },
    { installedVersion: "v22.23.4" },
    { installedFingerprint: "e".repeat(64) },
  ]) {
    assert.equal(canReuseNodeRuntime({ ...validRuntime, ...mismatch }), false);
  }
});

test("release artifact requires exact clean SHA and matching archive checksum", () => {
  assert.equal(validateReleaseArtifact({
    expectedSha: sha,
    identity: { commitSha: sha, worktreeDirty: false },
    expectedChecksum: checksum,
    actualChecksum: checksum,
  }), true);
  assert.throws(() => validateReleaseArtifact({ expectedSha: "short" }), /full lowercase/);
  assert.throws(() => validateReleaseArtifact({
    expectedSha: sha,
    identity: { commitSha: previousSha, worktreeDirty: false },
    expectedChecksum: checksum,
    actualChecksum: checksum,
  }), /identity/);
  assert.throws(() => validateReleaseArtifact({
    expectedSha: sha,
    identity: { commitSha: sha, worktreeDirty: false },
    expectedChecksum: checksum,
    actualChecksum: "d".repeat(64),
  }), /checksum/);
});

test("activation requires backup identity, production DB and prior SHA", () => {
  const expected = {
    backup: {
      backupId: "20261201T120000Z",
      server: "cv8301755.novalocal",
      database: "polezno_production",
      targetReleaseSha: sha,
      previousProductionSha: previousSha,
    },
    expectedId: "20261201T120000Z",
    targetSha: sha,
    currentSha: previousSha,
    expectedHost: "cv8301755.novalocal",
    expectedDatabase: "polezno_production",
  };
  assert.equal(validateBackupMetadata(expected), true);
  assert.throws(() => validateBackupMetadata({ ...expected, backup: null }), /missing/);
  assert.throws(() => validateBackupMetadata({
    ...expected,
    backup: { ...expected.backup, previousProductionSha: sha },
  }), /metadata/);
});

test("identical production SHA is a no-op, not a second activation", () => {
  assert.equal(isAlreadyActive(sha, sha), true);
  assert.equal(isAlreadyActive(previousSha, sha), false);
});

test("production process preflight accepts Linux-truncated Next process names only in the canonical cwd", () => {
  assert.equal(isExpectedProductionProcess({ comm: "next-server (v1", cwd: "/var/www/polezno" }), true);
  assert.equal(isExpectedProductionProcess({ comm: "node", cwd: "/var/www/polezno" }), false);
  assert.equal(isExpectedProductionProcess({ comm: "next-server", cwd: "/var/www/.stage" }), false);
});

test("sanitized rehearsal excludes private and Payload relation data with their parent tables", () => {
  for (const tableName of [
    "users", "users_rels", "users_sessions", "users_sessions_rels", "leads", "leads_rels", "owner_lead_inbox", "owner_push_subscriptions", "owner_push_deliveries", "crm_lead_assignments", "crm_lead_activity", "public_lead_intake", "fact_evidence", "fact_evidence_audit", "editor_tasks", "editor_task_audit",
    "payload_preferences", "payload_preferences_rels",
    "payload_locked_documents", "payload_locked_documents_rels",
    "payload_jobs", "payload_jobs_rels", "payload_jobs_log", "payload_jobs_log_rels",
  ]) {
    assert.equal(shouldExcludeSnapshotTableData(tableName), true, tableName);
  }
  assert.equal(shouldExcludeSnapshotTableData("articles"), false);
  assert.equal(shouldExcludeSnapshotTableData("media"), false);
});

test("build snapshot compatibility compares sanitized CMS data and refuses missing or changed fingerprints", () => {
  const source = {
    ...fingerprintContract,
    pgDumpVersion: "pg_dump (PostgreSQL) 16.15",
    dataFingerprint: checksum,
  };
  assert.equal(snapshotsHaveCompatibleContent(source, { ...source }), true);
  assert.equal(snapshotsHaveCompatibleContent(source, { ...source, dataFingerprint: "d".repeat(64) }), false);
  assert.equal(snapshotsHaveCompatibleContent(source, { ...source, pgDumpVersion: "pg_dump (PostgreSQL) 17.2" }), false);
  assert.equal(snapshotsHaveCompatibleContent({ ...source, pgDumpVersion: "pg_dump (PostgreSQL) 16.15 (Ubuntu A)" }, { ...source, pgDumpVersion: "pg_dump (PostgreSQL) 16.15 (Ubuntu B)" }), true);
  assert.equal(snapshotsHaveCompatibleContent(source, { pgDumpVersion: source.pgDumpVersion }), false);
  assert.throws(() => snapshotDataDumpArgs("unsafe;drop_database"), /safe database identifier/);
  const args = snapshotDataDumpArgs("polezno_production",ownershipFixture());
  assert.ok(args.includes("--restrict-key=IrkportalFingerprintV2"));
  assert.ok(args.includes("--exclude-table-data=public.users"));
  assert.ok(args.includes("--exclude-table-data=public.leads"));
  assert.ok(args.includes("--exclude-table-data=public.owner_lead_inbox"));
  assert.ok(args.includes("--exclude-table-data=public.owner_push_subscriptions"));
  assert.ok(args.includes("--exclude-table-data=public.owner_push_deliveries"));
  assert.ok(args.includes("--exclude-table-data=public.crm_lead_assignments"));
  // The same excluded table now holds private typed contact evidence and command receipts.
  assert.ok(args.includes("--exclude-table-data=public.crm_lead_activity"));
  assert.ok(args.includes("--exclude-table-data=public.public_lead_intake"));
  assert.ok(args.includes("--exclude-table-data=public.fact_evidence"));
  assert.ok(args.includes("--exclude-table-data=public.fact_evidence_audit"));
  assert.ok(args.includes("--exclude-table-data=public.editor_tasks"));
  assert.ok(args.includes("--exclude-table-data=public.editor_task_audit"));
  assert.ok(args.includes("--dbname"));
  assert.ok(args.includes("polezno_production"));
  assert.equal(args.includes("--table-data=public.articles"), false);
  for(const [seq,table] of SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS){assert(shouldExcludeSnapshotTableData(table));assert(args.includes("--exclude-table-data=public."+seq));}
  assert(!args.includes("--exclude-table-data=public.articles_id_seq"));assert(!args.includes("--exclude-table-data=public.unreviewed_id_seq"));
  assert.equal(snapshotsHaveCompatibleContent({pgDumpVersion:source.pgDumpVersion,dataFingerprint:source.dataFingerprint},source),false);
  assert.equal(snapshotsHaveCompatibleContent(source,{...source,fingerprintVersion:1}),false);
  assert.equal(snapshotsHaveCompatibleContent(source,{...source,sequenceOwnershipSha256:"f".repeat(64)}),false);
});

test("build disk-space preflight requires safe headroom on C: and D:", () => {
  const requiredFreeBytes = { "C:": 8, "D:": 20 };
  assert.equal(validateBuildDiskSpace({
    volumes: [{ drive: "C:", freeBytes: 8 }, { drive: "D:", freeBytes: 20 }],
    requiredFreeBytes,
  }), true);
  assert.throws(() => validateBuildDiskSpace({
    volumes: [{ drive: "C:", freeBytes: 7 }, { drive: "D:", freeBytes: 20 }],
    requiredFreeBytes,
  }), /requires at least 8 free bytes on C:/);
  assert.throws(() => validateBuildDiskSpace({
    volumes: [{ drive: "C:", freeBytes: 8 }],
    requiredFreeBytes,
  }), /could not verify D:/);
});

test("stage preflight counts expanded payload after compressed uploads are already on the server", () => {
  assert.equal(calculateMinimumStageFreeBytes({ artifactExpandedBytes: 900, runtimeBytes: 200 }), 1610613836);
  assert.throws(() => calculateMinimumStageFreeBytes({ artifactExpandedBytes: 0, runtimeBytes: 200 }), /valid expanded artifact/);
  assert.equal(calculateMinimumStageFreeBytes({
    artifactExpandedBytes: 900,
    runtimeBytes: 200,
    ownerMediaExpandedBytes: 100,
    transferBytes: 50,
    includeRuntime: false,
  }), 1610613786);
});

test("insufficient remote storage is rejected by the pre-transfer guard", () => {
  assert.equal(validateReleaseTransferSpace({ freeBytes: 101, requiredBytes: 100 }), true);
  assert.throws(() => validateReleaseTransferSpace({ freeBytes: 99, requiredBytes: 100 }), /before upload/);
  assert.throws(() => validateReleaseTransferSpace({ freeBytes: Number.NaN, requiredBytes: 100 }), /could not verify/);
});

test("Windows SSH key paths fail closed before any transfer can be attempted", () => {
  assert.equal(isValidWindowsSshKeyPath("C:\\Users\\owner\\.ssh\\irkportal_ed25519"), true);
  assert.equal(isValidWindowsSshKeyPath("D:/keys/irkportal"), true);
  for (const invalid of ["", "/home/owner/.ssh/key", "C:relative\\key", "C:\\bad\npath", "C:\\"]) {
    assert.equal(isValidWindowsSshKeyPath(invalid), false, invalid);
  }
});

test("release archive transfer reuses exact files, resumes matching prefixes and preserves conflicts", () => {
  const localSha256 = "a".repeat(64);
  const prefixSha256 = "b".repeat(64);
  assert.deepEqual(planReleaseArchiveTransfer({
    localBytes: 100,
    localSha256,
    remoteFinal: { exists: true, bytes: 100, sha256: localSha256 },
    remotePartial: { exists: false },
    localPrefixSha256: null,
  }), { action: "reuse", offset: 100, target: "final" });
  assert.deepEqual(planReleaseArchiveTransfer({
    localBytes: 100,
    localSha256,
    remoteFinal: { exists: false },
    remotePartial: { exists: true, bytes: 40, sha256: prefixSha256 },
    localPrefixSha256: prefixSha256,
  }), { action: "resume", offset: 40, target: "partial" });
  assert.deepEqual(planReleaseArchiveTransfer({
    localBytes: 100,
    localSha256,
    remoteFinal: { exists: false },
    remotePartial: { exists: false },
    localPrefixSha256: null,
  }), { action: "upload", offset: 0, target: "partial" });
  assert.throws(() => planReleaseArchiveTransfer({
    localBytes: 100,
    localSha256,
    remoteFinal: { exists: false },
    remotePartial: { exists: true, bytes: 40, sha256: "c".repeat(64) },
    localPrefixSha256: prefixSha256,
  }), /refusing overwrite/);
  assert.throws(() => planReleaseArchiveTransfer({
    localBytes: 100,
    localSha256,
    remoteFinal: { exists: true, bytes: 100, sha256: "c".repeat(64) },
    remotePartial: { exists: false },
    localPrefixSha256: null,
  }), /refusing overwrite/);
  assert.throws(() => planReleaseArchiveTransfer({
    localBytes: 100,
    localSha256,
    remoteFinal: { exists: true, bytes: 100, sha256: localSha256 },
    remotePartial: { exists: true, bytes: 40, sha256: prefixSha256 },
    localPrefixSha256: prefixSha256,
  }), /refusing ambiguity/);
});

test("owner media import is opt-in and requires its verified package", () => {
  assert.equal(shouldIncludeOwnerMediaImport({ requested: false, manifestHasOwnerMedia: true }), false);
  assert.equal(shouldIncludeOwnerMediaImport({ requested: true, manifestHasOwnerMedia: true }), true);
  assert.throws(() => shouldIncludeOwnerMediaImport({ requested: true, manifestHasOwnerMedia: false }), /no owner media package/);
});

test("already-applied migrations produce a no-op gate", () => {
  assert.equal(migrationNeedsApply({ migrations: [{ action: "already-applied" }, { action: "already-applied" }] }), false);
  assert.equal(migrationNeedsApply({ migrations: [{ action: "apply" }, { action: "already-applied" }] }), true);
});

test("the pipeline rejects a sequence that could activate before backup", () => {
  assert.throws(() => assertReleaseStepOrder([
    { name: "preflight" },
    { name: "activate" },
    { name: "backup" },
  ]), /out of order/);
});

test("the owner-experience migration gate is ordered after staging and before activation", () => {
  assert.equal(assertReleaseStepOrder([
    ...["preflight", "backup", "restore", "build", "artifact", "push", "stage", "migration", "activate", "acceptance"]
      .map((name) => ({ name })),
  ]), true);
  assert.throws(() => assertReleaseStepOrder([
    ...["preflight", "backup", "restore", "build", "artifact", "push", "stage", "activate", "migration"]
      .map((name) => ({ name })),
  ]), /out of order/u);
});

test("owner-experience migration gate expects the full registered plan", () => {
  const pipeline = readFileSync(new URL("../scripts/release-external.mjs", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../scripts/migrate-owner-experience.mjs", import.meta.url), "utf8");
  assert.match(pipeline, /const OWNER_MIGRATION_COUNT = EXPECTED_RELEASE_MIGRATIONS\.length;/u);
  assert.equal([...pipeline.matchAll(/expectedNames: EXPECTED_RELEASE_MIGRATIONS/gu)].length, 6);
  const expected = EXPECTED_RELEASE_MIGRATIONS.length;
  const names = [...runner.matchAll(/^    name: "(\d{8}_\d{6}_[a-z_]+)",$/gmu)].map((match) => match[1]);
  assert.ok(names.includes("20261217_090000_premium_navigation"));
  assert.ok(names.includes("20261219_200000_passport_stamp_details"));
  assert.ok(names.includes("20261222_120000_passport_media"));
  assert.ok(names.includes("20261224_020000_media_editorial_crop"));
  assert.ok(names.includes("20261224_090000_photo_caption_correction"));
  assert.ok(names.includes("20261224_100000_article_subtitle"));
  assert.ok(names.includes("20261224_130000_public_headings"));
  assert.ok(names.includes("20261224_160000_users_least_privilege"));
  assert.ok(names.includes("20261224_170000_owner_inbox"));
  assert.ok(names.includes("20261224_180000_owner_push"));
  assert.ok(names.includes("20261224_190000_crm_coordinator"));
  assert.ok(names.includes("20261224_200000_public_lead_idempotency"));
  assert.ok(names.includes("20261224_210000_fact_evidence"));
  assert.ok(names.includes("20261225_000100_editor_tasks"));
  assert.ok(names.includes("20261225_030000_crm_operator_receipts"));
  assert.ok(names.includes("20261225_135000_press_source_mark_frame"));
  assert.equal(new Set(names).size, names.length);
  assert.equal(expected, names.length);
  assert.deepEqual(names, EXPECTED_RELEASE_MIGRATIONS);
});

test("owner-experience migration reports accept only complete, explicit idempotent outcomes", () => {
  assert.equal(isValidBackupId("20261130T043956Z"), true);
  assert.equal(isValidBackupId("20261130T043956Z; touch /tmp/pwned"), false);
  assert.equal(isValidBackupId("../../tmp/pwned"), false);
  assert.equal(hasMigrationActions({
    status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS",
    migrations: [{ action: "apply" }, { action: "already-applied" }],
  }, {
    status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS",
    actions: ["apply", "already-applied"],
    expectedCount: 2,
  }), true);
  assert.equal(hasMigrationActions({
    status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS",
    migrations: [{ action: "apply" }],
  }, {
    status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS",
    actions: ["apply", "already-applied"],
    expectedCount: 2,
  }), false);
  assert.equal(hasMigrationActions({
    status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS",
    migrations: [null, { action: "already-applied" }],
  }, {
    status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS",
    actions: ["apply", "already-applied"],
    expectedCount: 2,
  }), false);
});

test("a failed additive migration prevents activation without code rollback", async () => {
  const calls = [];
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "backup", "restore", "build", "artifact", "push", "stage", "migration", "activate"]
      .map((name) => ({ name, run: async () => {
        calls.push(name);
        if (name === "migration") throw new Error("migration refused partial schema");
      } })),
    acquireLock: async () => ({ id: "lock" }),
    releaseLock: async (lock) => calls.push(`unlock:${lock.id}`),
    rollback: async () => assert.fail("no application was activated before migration passed"),
  }), (error) => error.step === "migration" && error.category === "deployment-failure");
  assert.deepEqual(calls, ["preflight", "backup", "restore", "build", "artifact", "push", "stage", "migration", "unlock:lock"]);
});

test("a build failure prevents push, staging and activation", async () => {
  const calls = [];
  const steps = ["preflight", "backup", "restore", "build", "push", "stage", "activate"]
    .map((name) => ({
      name,
      run: async () => {
        calls.push(name);
        if (name === "build") throw new Error("build failed");
      },
    }));

  await assert.rejects(executeReleasePipeline({
    steps,
    acquireLock: async () => ({}),
    releaseLock: async () => {},
    rollback: async () => assert.fail("rollback must not run before activation"),
  }), (error) => error.category === "deployment-failure" && error.step === "build" && /build failed/.test(error.message));
  assert.deepEqual(calls, ["preflight", "backup", "restore", "build"]);
});

test("a competing release lock prevents every pipeline step", async () => {
  let ran = false;
  await assert.rejects(executeReleasePipeline({
    steps: [{ name: "backup", run: async () => { ran = true; } }],
    acquireLock: async () => null,
    releaseLock: async () => {},
    rollback: async () => {},
  }), /Another release/);
  assert.equal(ran, false);
});

test("the production activation lock is acquired only after local build, artifact QA, and push", async () => {
  const calls = [];
  const stepNames = ["preflight", "backup", "restore", "build", "artifact", "qa", "push", "deploy-preflight", "deploy-backup", "stage", "migration", "activate", "acceptance"];
  const result = await executeReleasePipeline({
    steps: stepNames.map((name) => ({
      name,
      run: async () => {
        calls.push(name);
        return name === "deploy-preflight" ? { alreadyActive: false } : undefined;
      },
    })),
    lockAt: "deploy-preflight",
    acquireLock: async () => { calls.push("lock:acquire"); return { id: "production-lock" }; },
    releaseLock: async () => calls.push("lock:release"),
    rollback: async () => assert.fail("successful activation must not roll back"),
    releaseId: "release-20261215-test",
    targetSha: sha,
  });
  assert.equal(result.status, "complete");
  assert.ok(calls.indexOf("lock:acquire") > calls.indexOf("push"));
  assert.ok(calls.indexOf("lock:acquire") < calls.indexOf("deploy-preflight"));
  assert.equal(calls.at(-1), "lock:release");
});

test("a build-only QA run never acquires the production activation lock", async () => {
  const calls = [];
  const result = await executeReleasePipeline({
    steps: ["preflight", "backup", "restore", "build", "artifact", "qa"]
      .map((name) => ({ name, run: async () => calls.push(name) })),
    lockAt: null,
    acquireLock: async () => { calls.push("lock:acquire"); return { id: "unexpected" }; },
    releaseLock: async () => calls.push("lock:release"),
    rollback: async () => assert.fail("build-only QA must not roll back production"),
  });
  assert.equal(result.status, "complete");
  assert.deepEqual(calls, ["preflight", "backup", "restore", "build", "artifact", "qa"]);
});

test("QA failure leaves the already verified artifact intact and prevents push or staging", async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "irkportal-release-artifact-retain-"));
  const artifactPath = path.join(directory, "verified-release.tar.gz");
  writeFileSync(artifactPath, "verified-artifact-bytes", { flag: "wx" });
  const calls = [];
  try {
    await assert.rejects(executeReleasePipeline({
      steps: ["preflight", "backup", "restore", "build", "artifact", "qa", "push", "deploy-preflight", "stage"]
        .map((name) => ({ name, run: async () => {
          calls.push(name);
          if (name === "qa") throw new Error("browser harness unavailable");
        } })),
      lockAt: "deploy-preflight",
      acquireLock: async () => ({ id: "lock" }),
      releaseLock: async () => {},
      rollback: async () => assert.fail("QA failed before any activation"),
    }), (error) => error.step === "qa");
    assert.equal(existsSync(artifactPath), true);
    assert.equal(readFileSync(artifactPath, "utf8"), "verified-artifact-bytes");
    assert.equal(calls.includes("push"), false);
    assert.equal(calls.includes("stage"), false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a deployment lock refusal happens after reusable build work and before staging", async () => {
  const calls = [];
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "backup", "restore", "build", "artifact", "qa", "push", "deploy-preflight", "stage"]
      .map((name) => ({ name, run: async () => calls.push(name) })),
    lockAt: "deploy-preflight",
    acquireLock: async () => { calls.push("lock:refused"); return null; },
    releaseLock: async () => calls.push("lock:release"),
    rollback: async () => assert.fail("staging has not started"),
  }), (error) => error.step === "deploy-preflight" && /activation lock was not acquired/.test(error.message));
  assert.ok(calls.includes("qa"));
  assert.ok(calls.includes("push"));
  assert.ok(calls.includes("lock:refused"));
  assert.equal(calls.includes("stage"), false);
  assert.equal(calls.includes("lock:release"), false);
});

test("step telemetry includes release identity and deterministic duration", async () => {
  let time = 0;
  const events = [];
  await executeReleasePipeline({
    steps: [{ name: "preflight", run: async () => ({ alreadyActive: false }) }],
    lockAt: null,
    acquireLock: async () => null,
    releaseLock: async () => {},
    rollback: async () => {},
    releaseId: "release-telemetry-test",
    targetSha: sha,
    now: () => { time += 5; return time; },
    onStep: (name, status, details) => events.push({ name, status, details }),
  });
  assert.deepEqual(events.map(({ status }) => status), ["started", "complete"]);
  for (const { details } of events) {
    assert.equal(details.releaseId, "release-telemetry-test");
    assert.equal(details.targetSha, sha);
  }
  assert.equal(events[0].details.durationMs, 0);
  assert.equal(events[1].details.durationMs, 5);
});

test("filesystem lock is exclusive and is released only by its owner token", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "irkportal-release-lock-"));
  const lockPath = path.join(directory, "release.lock");
  try {
    const first = acquireExclusiveReleaseLock(lockPath, sha, "release-lock-test");
    assert.ok(first);
    const metadata = JSON.parse(readFileSync(lockPath, "utf8"));
    assert.equal(metadata.targetSha, sha);
    assert.equal(metadata.releaseId, "release-lock-test");
    assert.equal(Number.isInteger(metadata.pid), true);
    assert.equal(typeof metadata.startedAt, "string");
    assert.equal(acquireExclusiveReleaseLock(lockPath, previousSha), null);
    assert.equal(releaseExclusiveReleaseLock({ ...first, token: "wrong-token" }), false);
    assert.equal(releaseExclusiveReleaseLock(first), true);
    assert.ok(acquireExclusiveReleaseLock(lockPath, previousSha));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a failed post-deploy acceptance runs the supplied rollback exactly once", async () => {
  const calls = [];
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "backup", "restore", "build", "artifact", "push", "stage", "activate", "owner-photo-import", "acceptance"]
      .map((name) => ({
        name,
        run: async () => {
          calls.push(name);
          if (name === "acceptance") throw new Error("smoke failed");
        },
      })),
    acquireLock: async () => ({ id: "lock" }),
    releaseLock: async (lock) => calls.push(`unlock:${lock.id}`),
    rollback: async () => calls.push("rollback"),
  }), /smoke failed/);
  assert.equal(calls.filter((name) => name === "rollback").length, 1);
  assert.equal(calls.at(-1), "unlock:lock");
});

test("an owner photo import failure after activation triggers the supplied rollback", async () => {
  const calls = [];
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "backup", "restore", "build", "artifact", "push", "stage", "activate", "owner-photo-import", "acceptance"]
      .map((name) => ({
        name,
        run: async () => {
          calls.push(name);
          if (name === "owner-photo-import") throw new Error("owner media apply failed");
        },
      })),
    acquireLock: async () => ({ id: "lock" }),
    releaseLock: async (lock) => calls.push(`unlock:${lock.id}`),
    rollback: async ({ failedStep }) => {
      assert.equal(failedStep, "owner-photo-import");
      calls.push("rollback");
    },
  }), (error) => error.step === "owner-photo-import" && error.category === "deployment-failure" && error.rollbackStatus === "confirmed");
  assert.equal(calls.filter((name) => name === "rollback").length, 1);
  assert.deepEqual(calls.slice(-4), ["activate", "owner-photo-import", "rollback", "unlock:lock"]);
});

test("release diagnostics identify the failed acceptance step and retain its primary cause", async () => {
  const primary = new Error("sitemap did not contain /passport");
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "activate", "acceptance"].map((name) => ({
      name,
      run: async () => { if (name === "acceptance") throw primary; },
    })),
    acquireLock: async () => ({}),
    releaseLock: async () => {},
    rollback: async ({ failedStep }) => assert.equal(failedStep, "acceptance"),
  }), (error) => {
    assert.ok(error instanceof ReleasePipelineFailure);
    assert.equal(error.category, "acceptance-failure");
    assert.equal(error.step, "acceptance");
    assert.equal(error.primaryError, primary);
    assert.equal(error.rollbackStatus, "confirmed");
    assert.match(error.message, /sitemap did not contain \/passport/);
    return true;
  });
});

test("transient network failures are distinct from acceptance failures", async () => {
  const networkError = Object.assign(new Error("request failed"), { code: "ETIMEDOUT" });
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "activate", "acceptance"].map((name) => ({
      name,
      run: async () => { if (name === "acceptance") throw networkError; },
    })),
    acquireLock: async () => ({}),
    releaseLock: async () => {},
    rollback: async () => {},
  }), (error) => error.category === "transient-network-failure" && error.rollbackStatus === "confirmed");
});

test("release diagnostics redact credential-like values", async () => {
  await assert.rejects(executeReleasePipeline({
    steps: [{ name: "stage", run: async () => { throw new Error("transfer failed DATABASE_URL=postgres://app:private-pass@db.example/prod"); } }],
    acquireLock: async () => ({}),
    releaseLock: async () => {},
    rollback: async () => {},
  }), (error) => {
    assert.match(error.message, /DATABASE_URL=\[REDACTED\]/);
    assert.doesNotMatch(error.message, /private-pass/);
    return true;
  });
});

test("rollback failure is reported separately without hiding the original failure", async () => {
  const primary = new Error("health check returned 503");
  const rollbackError = new Error("rollback health check failed");
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "activate", "acceptance"].map((name) => ({
      name,
      run: async () => { if (name === "acceptance") throw primary; },
    })),
    acquireLock: async () => ({}),
    releaseLock: async () => {},
    rollback: async () => { throw rollbackError; },
  }), (error) => {
    assert.equal(error.category, "acceptance-failure");
    assert.equal(error.primaryError, primary);
    assert.equal(error.rollbackError, rollbackError);
    assert.equal(error.rollbackStatus, "failed");
    assert.match(error.message, /health check returned 503/);
    assert.match(error.message, /rollback health check failed/);
    return true;
  });
});

test("an activation error triggers restoration because activation may have partially switched the app", async () => {
  let restored = false;
  await assert.rejects(executeReleasePipeline({
    steps: ["preflight", "activate"].map((name) => ({
      name,
      run: async () => { if (name === "activate") throw new Error("activation interrupted after app switch"); },
    })),
    acquireLock: async () => ({}),
    releaseLock: async () => {},
    rollback: async ({ failedStep }) => { assert.equal(failedStep, "activate"); restored = true; },
  }), (error) => error.step === "activate" && error.rollbackStatus === "confirmed");
  assert.equal(restored, true);
});

test("cleanup retention preserves exactly the requested previous application path", () => {
  const retainedSha = "7".repeat(40);
  const staleSha = "8".repeat(40);
  const result = partitionReleaseCleanupTargets([
    `/var/www/.polezno-old-${retainedSha}`,
    `/var/www/.polezno-old-${staleSha}`,
    `/var/www/.polezno-old-${staleSha}`,
  ], retainedSha);
  assert.deepEqual(result.retained, [`/var/www/.polezno-old-${retainedSha}`]);
  assert.deepEqual(result.removable, [`/var/www/.polezno-old-${staleSha}`]);
  assert.throws(() => partitionReleaseCleanupTargets([], "short"), /full --retain-sha/);
});

test("dry-run can stop after read-only preflight without production mutation", async () => {
  const calls = [];
  const result = await executeReleasePipeline({
    steps: [{ name: "preflight", run: async () => { calls.push("preflight"); return { alreadyActive: true }; } }],
    acquireLock: async () => ({ id: "lock" }),
    releaseLock: async () => {},
    rollback: async () => {},
  });
  assert.equal(result.status, "already-active");
  assert.deepEqual(calls, ["preflight"]);
});

test("an isolated pg_dump override preserves version/hash guards and rejects shell or relative paths", () => {
  assert.equal(localPgDumpCommand(undefined), "pg_dump");
  assert.equal(localPgDumpCommand("/mnt/d/project/Temp/pg16.15/usr/lib/postgresql/16/bin/pg_dump"), "/mnt/d/project/Temp/pg16.15/usr/lib/postgresql/16/bin/pg_dump");
  for (const invalid of ["pg_dump", "/mnt/d/path with space/pg_dump", "/tmp/../pg_dump", "/tmp/pg_dump;true", "/tmp/other"]) {
    assert.throws(() => localPgDumpCommand(invalid), /safe absolute path/);
  }
  const hash = "a".repeat(64);
  assert.equal(snapshotsHaveCompatibleContent({...fingerprintContract,pgDumpVersion:"pg_dump (PostgreSQL) 16.15",dataFingerprint:hash},{...fingerprintContract,pgDumpVersion:"pg_dump (PostgreSQL) 16.16",dataFingerprint:hash}),false);
});
test("read-only public release probes retry transport failures but never swallow HTTP failures", async () => {
  let calls = 0;
  const delays = [];
  const response = await fetchReleaseProbe("https://example.test/health", {}, {
    fetchImpl: async () => {
      calls++;
      if (calls < 3) throw new TypeError("fetch failed");
      return { status: 503 };
    },
    sleep: async ms => { delays.push(ms); },
  });
  assert.equal(response.status, 503);
  assert.equal(calls, 3);
  assert.deepEqual(delays, [1000, 2000]);
  calls = 0;
  await assert.rejects(() => fetchReleaseProbe("https://example.test/", {}, {
    fetchImpl: async () => { calls++; throw new TypeError("network"); },
    sleep: async () => {},
  }), /network/);
  assert.equal(calls, 4);
  await assert.rejects(() => fetchReleaseProbe("https://example.test/", {method:"POST"}), /read-only/);
});


test("23-migration authoritative release report rejects missing, duplicated, reordered or wrong names", () => {
  const migrations=EXPECTED_RELEASE_MIGRATIONS.map((name,index)=>({name,action:index===EXPECTED_RELEASE_MIGRATIONS.length-1?"apply":"already-applied"}));
  const status="CMS_OWNER_MIGRATION_DRY_RUN_PASS";
  const options={status,actions:["apply","already-applied"],expectedCount:EXPECTED_RELEASE_MIGRATIONS.length,expectedNames:EXPECTED_RELEASE_MIGRATIONS};
  assert.equal(hasMigrationActions({status,migrations},options),true);
  assert.equal(hasMigrationActions({status,migrations:migrations.slice(0,-1)},options),false);
  assert.equal(hasMigrationActions({status,migrations:[...migrations.slice(0,-1),migrations[0]]},options),false);
  assert.equal(hasMigrationActions({status,migrations:[...migrations].reverse()},options),false);
  assert.equal(hasMigrationActions({status,migrations:[...migrations.slice(0,-1),{name:"unregistered",action:"apply"}]},options),false);
});


test("operational sequence exclusions require exact proven catalog ownership and reject old artifacts",()=>{
 const rows=ownershipFixture();
 assert.equal(rows.length,12);
 assert.equal(validateSnapshotSequenceOwnership(rows),SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256);
 assert.equal(hasSnapshotFingerprintContract(fingerprintContract),true);
 assert.equal(hasSnapshotFingerprintContract({fingerprintVersion:1,sequenceOwnershipSha256:SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256}),false);
 assert.equal(hasSnapshotFingerprintContract({}),false);
 assert.throws(()=>snapshotDataDumpArgs("polezno_production"),/inventory/);
 assert.throws(()=>validateSnapshotSequenceOwnership(rows.slice(1)),/inventory/);
 assert.throws(()=>validateSnapshotSequenceOwnership([...rows.slice(1),rows[1]]),/inventory/);
 for(const change of [{ownerTable:"articles"},{ownerSchema:"other"},{ownerColumn:"different"},{kind:"r"},{dependency:null},{ownerKind:"v"},{sequence:"unreviewed_id_seq"}]){
  assert.throws(()=>snapshotDataDumpArgs("polezno_production",[{...rows[0],...change},...rows.slice(1)]),/ownership/);
 }
 const release=readFileSync(new URL("../scripts/release-external.mjs",import.meta.url),"utf8");
 assert.match(release,/snapshotDataDumpArgs\(PRODUCTION_DB, sequenceOwnership\)/);
 assert.match(release,/snapshotDataDumpArgs\(database, sequenceOwnership\)/);
 assert.match(release,/!hasSnapshotFingerprintContract\(sourceSnapshot\)/);
 assert.match(release,/fingerprintVersion: backup\.fingerprintVersion/);
 assert.match(release,/sequenceOwnershipSha256: backup\.sequenceOwnershipSha256/);
});
