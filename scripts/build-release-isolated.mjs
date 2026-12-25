#!/usr/bin/env node
/**
 * Isolated release build — requires SSH-tunneled disposable PostgreSQL on VPS.
 * Never uses production DATABASE_URL or VPS credentials.
 */
import { execSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeReleaseIdentityFromBuild } from "./write-release-identity.mjs";
import { assertMigratedReleaseReport, releaseDatabaseName, RELEASE_READ_ONLY_PGOPTIONS } from "../lib/release-isolated-schema.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GIT = ["git", "-c", `safe.directory=${root}`];

async function loadGuard() {
  const mod = await import(
    pathToFileURL(path.join(root, "lib/build-database-guard.ts")).href
  );
  return mod;
}

function runBuild(buildEnv) {
  console.log("\n> npm run build");
  execSync("npm run build", {
    cwd: root,
    stdio: "inherit",
    env: buildEnv,
  });
}

const disposableUrl = process.env.PHASE15_DISPOSABLE_DATABASE_URL?.trim();
if (!disposableUrl) {
  console.error("BUILD ENVIRONMENT BLOCKED: PHASE15_DISPOSABLE_DATABASE_URL is not set.");
  process.exit(1);
}

const guard = await loadGuard();
try {
  guard.assertDisposableDatabaseUrl(disposableUrl);
  releaseDatabaseName(disposableUrl);
  await guard.verifyRuntimeDatabaseHandshake(disposableUrl);
  console.log("✓ Disposable database URL and runtime handshake verified");
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`BUILD ENVIRONMENT BLOCKED: ${message}`);
  process.exit(1);
}

const archivedBuild = process.env.IRKPORTAL_BUILD_SOURCE === "git-archive";
const providedSha = process.env.IRKPORTAL_RELEASE_SHA?.trim();
if (archivedBuild && !/^[0-9a-f]{40}$/.test(providedSha || "")) {
  console.error("BUILD ENVIRONMENT BLOCKED: archived source requires an exact release SHA.");
  process.exit(1);
}
const sha = archivedBuild
  ? providedSha
  : spawnSync(GIT[0], [...GIT.slice(1), "rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).stdout.trim();
const buildTimestamp = new Date().toISOString();

const payloadSecret =
  process.env.PHASE15_PAYLOAD_SECRET?.trim() ||
  randomBytes(32).toString("hex");

const allowedBuildEnvironment = new Set([
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "LANG",
  "LC_ALL",
  "TMPDIR",
  "CI",
  "NEXT_TELEMETRY_DISABLED",
  "NPM_CONFIG_CACHE",
]);
const sanitizedBuildEnvironment = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => allowedBuildEnvironment.has(key)),
);

const buildEnv = {
  ...sanitizedBuildEnvironment,
  PAYLOAD_SECRET: payloadSecret,
  DATABASE_URL: disposableUrl,
  GIT_COMMIT_SHA: sha || "unknown",
  BUILD_TIMESTAMP: buildTimestamp,
  NODE_ENV: "production",
  PGOPTIONS: RELEASE_READ_ONLY_PGOPTIONS,
  NEXT_PUBLIC_SERVER_URL:
    process.env.NEXT_PUBLIC_SERVER_URL || "https://xn--e1aediabqeeaegncqpq.xn--p1ai",
  ALLOW_DEMO_FALLBACK: "false",
  PHASE15_DB_POOL_MAX: "4",
  NEXT_PRIVATE_BUILD_WORKER_COUNT: "1",
  // Fixed child-only ceiling; do not inherit arbitrary NODE_OPTIONS from the caller.
  NODE_OPTIONS: "--max-old-space-size=4096",
};

delete buildEnv.PHASE15_DISPOSABLE_DATABASE_URL;
delete buildEnv.PHASE15_PAYLOAD_SECRET;

try {
  // The external pipeline has already applied the guarded migrations to this
  // disposable snapshot. Dev schema push must never alter a release snapshot.
  const database = releaseDatabaseName(disposableUrl);
  const result = spawnSync(process.execPath, ["--import", "tsx/esm", "scripts/migrate-owner-experience.mjs", "--rehearsal", "--expected-database", database], {
    cwd: root, env: buildEnv, encoding: "utf8",
  });
  if (result.status !== 0 || result.error) {
    console.error("Read-only migration verification failed");
    throw new Error("Release migration gate blocked");
  }
  const reportLine = result.stdout.split(/\r?\n/u).find(line => line.startsWith('{"status":"CMS_OWNER_MIGRATION_'));
  assertMigratedReleaseReport(reportLine ? JSON.parse(reportLine) : null, database);
  console.log("Read-only migration ledger and markers verified");
  const schema = spawnSync(process.execPath, ["--import", "tsx/esm", "scripts/verify-release-schema.mjs"], {
    cwd: root, env: buildEnv, stdio: "inherit",
  });
  if (schema.status !== 0 || schema.error) throw new Error("Canonical schema gate blocked");
  runBuild(buildEnv);
  writeReleaseIdentityFromBuild({
    root,
    commitSha: buildEnv.GIT_COMMIT_SHA,
    buildTimestamp,
    ...(archivedBuild ? { worktreeDirty: false } : {}),
  });
  console.log("\n✓ Isolated release build complete");
  console.log(`  GIT_COMMIT_SHA=${buildEnv.GIT_COMMIT_SHA}`);
  console.log(`  BUILD_TIMESTAMP=${buildTimestamp}`);
} catch {
  console.error("\n✗ Isolated release build failed");
  process.exit(1);
} finally {
  delete process.env.DATABASE_URL;
  delete process.env.PAYLOAD_SECRET;
}
