import { mkdtempSync, rmSync } from "node:fs";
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
  waitForHealthyRelease,
  nodeRuntimePath,
  validateReleaseArtifact,
} from "../lib/external-release-pipeline.mjs";
import { partitionReleaseCleanupTargets } from "../lib/release-retention.mjs";
import { containsVisibleText, hasImageWithAlt, hasReviewedOwnerPhotoCredits, resolveOwnerPhotoPhotographer } from "../lib/owner-photo-acceptance.mjs";

const sha = "a".repeat(40);
const previousSha = "b".repeat(40);
const checksum = "c".repeat(64);

test("owner photo acceptance reads visible bylines across React text separators", () => {
  const sources = {
    irkutsk: { photographer: "Илья Киселёв" },
    alena: { photographer: "Анна Самойлова" },
  };
  const html = '<p>Автор: <!-- -->Илья Киселёв</p><p>Автор: <!-- -->Анна Самойлова</p>';
  assert.equal(hasReviewedOwnerPhotoCredits(html, sources), true);
  assert.equal(hasReviewedOwnerPhotoCredits('<p>Автор: Илья Киселёв</p>', sources), false);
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
    "users", "users_rels", "users_sessions", "users_sessions_rels", "leads", "leads_rels",
    "payload_preferences", "payload_preferences_rels",
    "payload_locked_documents", "payload_locked_documents_rels",
    "payload_jobs", "payload_jobs_rels", "payload_jobs_log", "payload_jobs_log_rels",
  ]) {
    assert.equal(shouldExcludeSnapshotTableData(tableName), true, tableName);
  }
  assert.equal(shouldExcludeSnapshotTableData("articles"), false);
  assert.equal(shouldExcludeSnapshotTableData("media"), false);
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

test("filesystem lock is exclusive and is released only by its owner token", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "irkportal-release-lock-"));
  const lockPath = path.join(directory, "release.lock");
  try {
    const first = acquireExclusiveReleaseLock(lockPath, sha);
    assert.ok(first);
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
