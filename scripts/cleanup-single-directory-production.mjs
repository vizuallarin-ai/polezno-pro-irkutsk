#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { partitionReleaseCleanupTargets } from "../lib/release-retention.mjs";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i].startsWith("--")) args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
}
const expectedSha = args.get("--expected-sha");
const retainSha = args.get("--retain-sha");
const expectedHost = args.get("--expected-hostname");
const execute = args.has("--execute");
const root = "/var/www";
const app = path.join(root, "polezno");
const releaseRoot = path.join(root, "polezno-releases");
const allowedReleaseNames = new Set([
  "12f2f70-production",
  "22e71fd0f0bfb80118245220077df5d2f7e3c8fe-production",
  "0250bf9-production",
  "9639fd2",
  "ccdc7c306b63243cbfa74d97f82cf249ec6cca40",
]);

function fail(message) { throw new Error(message); }
function isSymbolicLink(target) { return fs.lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink() ?? false; }
function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { encoding: "utf8", stdio: options.stdio || "pipe" });
  if (result.status !== 0) fail(`${command} check failed.`);
  return result.stdout || "";
}
function health() {
  const body = JSON.parse(run("curl", ["-fsS", "--max-time", "5", "http://127.0.0.1:3001/api/health"]));
  return body;
}
function sizeBytes(target, seen = new Set()) {
  if (!fs.existsSync(target)) return 0;
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) return 0;
  if (stat.isFile()) {
    const inode = `${stat.dev}:${stat.ino}`;
    if (seen.has(inode)) return 0;
    seen.add(inode);
    return stat.size;
  }
  return fs.readdirSync(target).reduce((sum, name) => sum + sizeBytes(path.join(target, name), seen), 0);
}
function diskUsed() {
  const info = fs.statfsSync(root);
  return Number(info.blocks - info.bfree) * Number(info.bsize);
}
function assertNoActiveReference(target, pm2, ignoredPointer = null) {
  if (fs.lstatSync(target).isSymbolicLink()) fail(`Refusing recursive cleanup of symlink ${target}`);
  const abs = path.resolve(target);
  if (pm2.some((proc) => [proc.pm2_env?.pm_cwd, proc.pm2_env?.pm_exec_path].some((value) => path.resolve(String(value || "")) === abs || String(value || "").startsWith(`${abs}${path.sep}`)))) fail(`Target still referenced by PM2: ${target}`);
  for (const pointer of ["/var/www/polezno-current", "/var/www/polezno-current-production"]) {
    if (pointer === ignoredPointer) continue;
    if (isSymbolicLink(pointer) && fs.realpathSync(pointer) === abs) fail(`Target remains a symlink destination: ${target}`);
  }
}

try {
  if (os.hostname() !== expectedHost || expectedHost !== "cv8301755.novalocal") fail("Production host identity mismatch.");
  if (!/^[0-9a-f]{40}$/.test(expectedSha || "")) fail("Pass the full --expected-sha.");
  if (!/^[0-9a-f]{40}$/.test(retainSha || "")) fail("Pass the full --retain-sha for the previous working application.");
  const identity = JSON.parse(fs.readFileSync(path.join(app, ".next/release-identity.json"), "utf8"));
  if (identity.commitSha !== expectedSha) fail("Canonical app build identity does not match the requested SHA.");
  const healthBody = health();
  if (healthBody.commitSha !== expectedSha || healthBody.status !== "ok" || healthBody.database !== "up" || healthBody.app !== "up") fail("Production health/SHA check failed.");
  const pm2 = JSON.parse(run("runuser", ["-u", "deploy", "--", "pm2", "jlist"]));
  const production = pm2.filter((proc) => proc.name === "polezno-production");
  if (production.length !== 1 || production[0].pm2_env.status !== "online" || production[0].pm2_env.pm_cwd !== app || production[0].pm2_env.restart_time > 2 || String(production[0].pm2_env.env?.PORT || "") !== "3001") fail("PM2 does not show one stable production process in the canonical directory on port 3001.");
  if (fs.realpathSync(path.join(app, "public/media")) !== "/var/www/polezno-shared/media") fail("Shared media link is not canonical.");
  const port = run("bash", ["-lc", "ss -ltnH 'sport = :3001'"]).trim();
  if (!port) fail("Production listener is absent on port 3001.");

  const previousPointer = "/var/www/polezno-current-production";
  const oldTargets = [];
  if (isSymbolicLink(previousPointer)) {
    const target = fs.realpathSync(previousPointer);
    if (!target.startsWith(`${releaseRoot}${path.sep}`)) fail("Previous production pointer resolves outside the known release catalog.");
    oldTargets.push(target);
  }
  const releaseDirs = (fs.existsSync(releaseRoot) ? fs.readdirSync(releaseRoot) : []).filter((name) => allowedReleaseNames.has(name)).map((name) => path.join(releaseRoot, name));
  for (const target of releaseDirs) if (target !== fs.realpathSync(app)) oldTargets.push(target);
  for (const name of fs.readdirSync(root)) {
    if (/^\.polezno-old-[0-9a-f]{40}$/.test(name)) oldTargets.push(path.join(root, name));
  }
  const allCandidates = [...new Set(oldTargets)].filter((target) => fs.existsSync(target));
  const { retained, removable: candidates, retainedPath } = partitionReleaseCleanupTargets(allCandidates, retainSha);
  if (execute && retained.length !== 1) fail(`The requested rollback application ${retainSha} is not present at its canonical path; refusing cleanup.`);
  if (retained.length === 1) {
    const retainedIdentity = JSON.parse(fs.readFileSync(path.join(retainedPath, ".next/release-identity.json"), "utf8"));
    if (retainedIdentity.commitSha !== retainSha) fail("The retained rollback directory identity does not match --retain-sha.");
    if (!fs.existsSync(path.join(retainedPath, "node_modules/next/dist/bin/next"))) fail("The retained rollback directory is missing its Next runtime.");
    if (fs.realpathSync(path.join(retainedPath, ".env.production")) !== "/var/www/polezno-shared/env/production.env") fail("The retained rollback environment link is not canonical.");
    if (fs.realpathSync(path.join(retainedPath, "public/media")) !== "/var/www/polezno-shared/media") fail("The retained rollback media link is not canonical.");
    const retainedPointer = ["/var/www/polezno-current", previousPointer].find((pointer) => isSymbolicLink(pointer) && fs.realpathSync(pointer) === retainedPath) || null;
    assertNoActiveReference(retainedPath, pm2, retainedPointer);
  }
  const beforeBytes = diskUsed();
  const seenInodes = new Set();
  const targetSizes = candidates.map((target) => ({ path: target, bytes: sizeBytes(target, seenInodes) }));
  const retainedBytes = retained.reduce((sum, target) => sum + sizeBytes(target), 0);
  console.log(JSON.stringify({ mode: execute ? "execute" : "dry-run", sha: expectedSha, retainedRollback: retained.length ? { sha: retainSha, path: retainedPath, bytes: retainedBytes } : { sha: retainSha, path: retainedPath, present: false }, app, health: healthBody.status, pm2: { status: production[0].pm2_env.status, pid: production[0].pid, restarts: production[0].pm2_env.restart_time, port: 3001 }, candidates: targetSizes, diskUsedBefore: beforeBytes }, null, 2));
  if (!execute) process.exit(0);

  // Validate the complete deletion set before removing the obsolete pointer or any files.
  for (const target of candidates) {
    assertNoActiveReference(target, pm2, previousPointer);
    if (target.startsWith(`${releaseRoot}${path.sep}`)) {
      if (!allowedReleaseNames.has(path.basename(target))) fail(`Release cleanup allowlist refused ${target}`);
    } else if (!/^\/var\/www\/\.polezno-old-[0-9a-f]{40}$/.test(target)) {
      fail(`Temporary cleanup allowlist refused ${target}`);
    }
  }
  if (isSymbolicLink(previousPointer) && fs.realpathSync(previousPointer) !== retainedPath) fs.unlinkSync(previousPointer);
  for (const target of candidates) {
    assertNoActiveReference(target, pm2);
    if (target.startsWith(`${releaseRoot}${path.sep}`)) {
      if (!allowedReleaseNames.has(path.basename(target))) fail(`Release cleanup allowlist refused ${target}`);
    } else if (!/^\/var\/www\/\.polezno-old-[0-9a-f]{40}$/.test(target)) {
      fail(`Temporary cleanup allowlist refused ${target}`);
    }
    fs.rmSync(target, { recursive: true, force: false });
  }
  const afterBytes = diskUsed();
  console.log(JSON.stringify({ status: "cleanup-pass", removed: targetSizes.map((item) => item.path), retainedRollback: { sha: retainSha, path: retainedPath, bytes: retainedBytes }, removedBytesByScan: targetSizes.reduce((sum, item) => sum + item.bytes, 0), diskUsedBefore: beforeBytes, diskUsedAfter: afterBytes, reclaimedBytes: beforeBytes - afterBytes, stagingPointerPreserved: isSymbolicLink("/var/www/polezno-current"), sharedEnvPreserved: fs.existsSync("/var/www/polezno-shared/env/production.env"), mediaPreserved: fs.existsSync("/var/www/polezno-shared/media") }, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Production cleanup failed.");
  process.exit(1);
}
