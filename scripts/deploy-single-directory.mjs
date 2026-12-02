#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { writeReleaseIdentityArtifact } from "./write-release-identity.mjs";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";
import { assertPm2PortOwnership, assertPm2Process, normalizePm2Process } from "../lib/pm2-runtime-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i].startsWith("--")) args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
}
const expectedSha = args.get("--expected-sha");
const expectedHost = args.get("--expected-hostname");
const backupId = args.get("--backup-id");
const execute = args.has("--execute");
const buildOnly = args.has("--build-only");
const activate = args.has("--activate");
const appDir = "/var/www/polezno";
const sharedDir = "/var/www/polezno-shared";
const productionNode = `${sharedDir}/runtime/node-v22.23.5/bin/node`;

function fail(message) { throw new Error(message); }
function isSymbolicLink(target) { return fs.lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink() ?? false; }
function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { cwd: options.cwd || root, env: options.env || process.env, encoding: "utf8", stdio: options.stdio || "inherit" });
  if (result.status !== 0) fail(`${command} failed (${result.status ?? result.signal}).`);
  return result.stdout || "";
}
function assertSha(value) { if (!/^[0-9a-f]{40}$/.test(value || "")) fail("--expected-sha must be a full 40-character lowercase SHA."); }
function parseEnvFile(filePath) {
  const output = {};
  for (const raw of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const at = line.indexOf("=");
    if (at < 1) continue;
    const key = line.slice(0, at).trim();
    let value = line.slice(at + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    output[key] = value;
  }
  return output;
}
function verifySource() {
  const marker = path.join(root, ".phase-a-source-sha");
  assertSha(expectedSha);
  if (!fs.existsSync(marker) || fs.readFileSync(marker, "utf8").trim() !== expectedSha) fail("Transported source SHA marker mismatch.");
}
function healthMatches(sha) {
  try {
    const response = spawnSync("curl", ["-fsS", "--max-time", "3", "http://127.0.0.1:3001/api/health"], { encoding: "utf8" });
    if (response.status !== 0) return false;
    const body = JSON.parse(response.stdout);
    return body.commitSha === sha && body.status === "ok" && body.database === "up" && body.app === "up";
  } catch { return false; }
}
function waitForHealth(sha, seconds = 45) {
  for (let i = 0; i < seconds; i += 1) {
    if (healthMatches(sha)) return true;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
  return false;
}

try {
  if (process.platform !== "linux") fail("This deployment runner must execute on the Linux VPS after verified source transport.");
  if (os.hostname() !== expectedHost || expectedHost !== "cv8301755.novalocal") fail("Production host identity mismatch.");
  verifySource();
  if (!fs.existsSync(path.join(sharedDir, "env", "production.env")) || !fs.existsSync(path.join(sharedDir, "media"))) fail("Shared production env or media storage is missing.");
  const prodEnv = parseEnvFile(path.join(sharedDir, "env", "production.env"));
  if (!prodEnv.DATABASE_URL || new URL(prodEnv.DATABASE_URL).pathname.replace(/^\//, "") !== "polezno_production") fail("Shared environment does not target the expected production database.");
  const buildUrl = process.env.PHASE_A_DISPOSABLE_BUILD_DATABASE_URL;
  let parsedBuild = null;
  if (buildOnly) {
    if (!buildUrl) fail("PHASE_A_DISPOSABLE_BUILD_DATABASE_URL is required; production DB is forbidden during build.");
    parsedBuild = new URL(buildUrl);
    if (!["localhost", "127.0.0.1", "::1"].includes(parsedBuild.hostname) || !/^polezno_editor_phase_(?:a|b1)_/.test(parsedBuild.pathname.slice(1))) fail("Build DB must be a named Phase A/B.1 disposable rehearsal database on localhost.");
  }
  const stat = fs.statfsSync("/var/www");
  const freeBytes = Number(stat.bavail) * Number(stat.bsize);
  if (freeBytes < 1.5 * 1024 ** 3) fail("Less than 1.5 GiB free on /var/www before build.");
  const currentPointer = "/var/www/polezno-current-production";
  const currentAppPath = fs.existsSync(appDir) ? fs.realpathSync(appDir) : fs.existsSync(currentPointer) ? fs.realpathSync(currentPointer) : null;
  const currentAppSha = currentAppPath && fs.existsSync(path.join(currentAppPath, ".next", "release-identity.json"))
    ? JSON.parse(fs.readFileSync(path.join(currentAppPath, ".next", "release-identity.json"), "utf8")).commitSha
    : null;
  if (buildOnly === activate) fail("Choose exactly one mode: --build-only or --activate.");
  if (activate) {
    if (!fs.existsSync(productionNode)) fail("The pinned production Node runtime is missing from shared storage.");
    const nodeVersion = run(productionNode, ["--version"], { stdio: "pipe" }).trim();
    if (nodeVersion !== "v22.23.5") fail("The pinned production Node runtime version is not v22.23.5.");
  }
  console.log(JSON.stringify({ mode: execute ? (buildOnly ? "build-only" : "activate") : "dry-run", host: os.hostname(), targetSha: expectedSha, currentAppSha, appDir, dbName: "polezno_production", buildDatabase: parsedBuild?.pathname.slice(1) || null, backupId: backupId || null, freeBytes }, null, 2));
  if (!execute) process.exit(0);

  const stageDir = `/var/www/.polezno-stage-${expectedSha}`;
  const oldDir = `/var/www/.polezno-old-${currentAppSha || "initial"}`;
  if (!currentAppSha || !currentAppPath || !healthMatches(currentAppSha)) fail("Existing production pointer/health identity is not verifiable.");
  if (buildOnly && (fs.existsSync(stageDir) || fs.existsSync(oldDir))) fail("A scoped staging/old directory already exists; inspect it before continuing.");
  if (activate) {
    if (!fs.existsSync(stageDir) || !fs.existsSync(path.join(stageDir, ".next/release-identity.json"))) fail("The exact built staging directory is missing; run --build-only first.");
    const stagedIdentity = JSON.parse(fs.readFileSync(path.join(stageDir, ".next/release-identity.json"), "utf8"));
    if (stagedIdentity.commitSha !== expectedSha) fail("Built staging identity does not match the target SHA.");
    const backupMetadata = assertProductionTarget({ root: stageDir, expectedDatabase: "polezno_production", expectedHostname: expectedHost, expectedSha, backupId, databaseName: "polezno_production" });
    if (backupMetadata.previousProductionSha !== currentAppSha) fail("Backup metadata previous SHA does not match the live production artifact.");
    if (fs.existsSync(oldDir)) fail("A scoped previous-app directory already exists; inspect it before activation.");
  }
  if (buildOnly) fs.mkdirSync(stageDir, { mode: 0o755 });
  try {
    if (buildOnly) {
      fs.cpSync(root, stageDir, { recursive: true, filter: (source) => !["node_modules", ".next", ".git", "owner-content-private"].includes(path.basename(source)) });
      fs.writeFileSync(path.join(stageDir, ".phase-a-source-sha"), `${expectedSha}\n`);
      fs.mkdirSync(path.join(stageDir, "public"), { recursive: true });
      fs.symlinkSync(path.join(sharedDir, "env", "production.env"), path.join(stageDir, ".env.production"));

      run("chown", ["-R", "deploy:deploy", stageDir]);
      const buildEnv = { ...process.env, ...prodEnv, DATABASE_URL: buildUrl, GIT_COMMIT_SHA: expectedSha, BUILD_TIMESTAMP: new Date().toISOString(), NODE_ENV: "production", NEXT_PUBLIC_SERVER_URL: prodEnv.NEXT_PUBLIC_SERVER_URL || "https://xn--e1aediabqeeaegncqpq.xn--p1ai" };
      delete buildEnv.PHASE_A_DISPOSABLE_BUILD_DATABASE_URL;
      run("runuser", ["-u", "deploy", "--", "/usr/bin/npm", "ci", "--include=dev", "--no-audit", "--no-fund"], { cwd: stageDir, env: buildEnv });
      run("runuser", ["-u", "deploy", "--", "/usr/bin/npm", "run", "build"], { cwd: stageDir, env: buildEnv });
      // Turbopack rejects public symlinks outside its build root. Media is runtime storage.
      fs.symlinkSync(path.join(sharedDir, "media"), path.join(stageDir, "public", "media"), "dir");
      writeReleaseIdentityArtifact({ root: stageDir, commitSha: expectedSha, buildTimestamp: buildEnv.BUILD_TIMESTAMP, worktreeDirty: false });
      const builtIdentity = JSON.parse(fs.readFileSync(path.join(stageDir, ".next", "release-identity.json"), "utf8"));
      if (builtIdentity.commitSha !== expectedSha) fail("Linux build output identity does not match the target SHA.");
      console.log(JSON.stringify({ status: "build-pass-awaiting-migration-and-content", sha: expectedSha, stagedAppDir: stageDir }, null, 2));
      process.exit(0);
    }

    const pm2 = (pm2Args) => run("runuser", ["-u", "deploy", "--", "pm2", ...pm2Args], { cwd: "/var/www", env: { ...process.env, ...prodEnv, NODE_ENV: "production", PORT: "3001" }, stdio: pm2Args[0] === "jlist" ? "pipe" : undefined });
    const assertRuntime = (expectedCwd) => {
      const process = normalizePm2Process(JSON.parse(pm2(["jlist"])), "polezno-production");
      assertPm2Process(process, { status: "online", interpreter: productionNode, cwd: expectedCwd });
      assertPm2PortOwnership(process, 3001, run("/usr/bin/ss", ["-ltnHp", "sport = :3001"], { cwd: "/var/www", stdio: "pipe" }));
      if (process.pid < 1) fail("PM2 reported an invalid production PID.");
    };
    const rollbackPath = fs.existsSync(appDir) ? oldDir : currentAppPath;
    if (fs.existsSync(appDir) && !currentAppSha) fail("/var/www/polezno exists but has no readable previous build identity; refusing replacement.");
    let previousMoved = false;
    let stagedMoved = false;
    try {
      pm2(["stop", "polezno-production"]);
      pm2(["delete", "polezno-production"]);
      if (fs.existsSync(appDir)) {
        fs.renameSync(appDir, oldDir);
        previousMoved = true;
      }
      fs.renameSync(stageDir, appDir);
      stagedMoved = true;
      pm2(["start", path.join(appDir, "node_modules/next/dist/bin/next"), "--name", "polezno-production", "--cwd", appDir, "--interpreter", productionNode, "--", "start", "--port", "3001"]);
      if (!waitForHealth(expectedSha)) throw new Error("Production health/SHA check failed after single-directory activation.");
      assertRuntime(appDir);
      pm2(["save"]);
    } catch (error) {
      try { pm2(["delete", "polezno-production"]); } catch {}
      if (stagedMoved) fs.renameSync(appDir, stageDir);
      if (rollbackPath) {
        const fallbackDir = rollbackPath === oldDir ? appDir : rollbackPath;
        if (previousMoved) fs.renameSync(oldDir, appDir);
        pm2(["start", path.join(fallbackDir, "node_modules/next/dist/bin/next"), "--name", "polezno-production", "--cwd", fallbackDir, "--interpreter", productionNode, "--", "start", "--port", "3001"]);
        if (!currentAppSha || !waitForHealth(currentAppSha)) fail("Application rollback could not be confirmed healthy; keep old app path and inspect immediately.");
        assertRuntime(fallbackDir);
        pm2(["save"]);
      }
      throw error;
    }

    console.log(JSON.stringify({ status: "switched-awaiting-live-acceptance", sha: expectedSha, appDir, previousAppPath: currentAppPath, previousAppRetainedForAcceptance: fs.existsSync(oldDir) || currentAppPath !== appDir, cleanupRequiredAfterAcceptance: true, productionPointerRetainedUntilAcceptance: isSymbolicLink(currentPointer) }, null, 2));
  } catch (error) {
    if (fs.existsSync(stageDir)) fs.rmSync(stageDir, { recursive: true, force: true });
    throw error;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Single-directory deployment failed.");
  process.exit(1);
}
