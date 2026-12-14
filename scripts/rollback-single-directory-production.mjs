#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { waitForHealthyRelease } from "../lib/external-release-pipeline.mjs";
import { assertPm2PortOwnership, assertPm2Process, normalizePm2Process } from "../lib/pm2-runtime-contract.mjs";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i].startsWith("--")) args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
}
const expectedHost = args.get("--expected-hostname");
const currentSha = args.get("--expected-current-sha");
const previousSha = args.get("--previous-sha");
const execute = args.has("--execute");
const appDir = "/var/www/polezno";
const pointer = "/var/www/polezno-current-production";
const productionNode = "/var/www/polezno-shared/runtime/node-v22.23.5/bin/node";

function fail(message) { throw new Error(message); }
function isSymbolicLink(target) { return fs.lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink() ?? false; }
function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { encoding: "utf8", stdio: options.stdio || "pipe", cwd: options.cwd || appDir, env: options.env || process.env });
  if (result.status !== 0) fail(`${command} failed (${result.status ?? result.signal}).`);
  return result.stdout || "";
}
function artifactSha(dir) {
  const file = path.join(dir, ".next/release-identity.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).commitSha : null;
}
function productionEnv() {
  const output = {};
  for (const raw of fs.readFileSync("/var/www/polezno-shared/env/production.env", "utf8").split(/\r?\n/)) {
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
async function healthMatches(sha) {
  const result = await waitForHealthyRelease(sha, () => {
    const output = run("curl", ["-fsS", "--max-time", "4", "http://127.0.0.1:3001/api/health"]);
    return JSON.parse(output);
  });
  if (!result.healthy) console.error(`Release ${sha} did not pass health after ${result.attempts} probes within 30 seconds.`);
  return result.healthy;
}

try {
  if (os.hostname() !== expectedHost || expectedHost !== "cv8301755.novalocal") fail("Production host identity mismatch.");
  if (!/^[0-9a-f]{40}$/.test(currentSha || "") || !/^[0-9a-f]{40}$/.test(previousSha || "")) fail("Both full SHA values are required.");
  if (artifactSha(appDir) !== currentSha) fail("Canonical directory does not match expected current SHA.");
  if (!fs.existsSync(productionNode) || run(productionNode, ["--version"]).trim() !== "v22.23.5") fail("Pinned production Node runtime is missing or has the wrong version.");
  let previousDir = null;
  if (isSymbolicLink(pointer)) {
    const resolved = fs.realpathSync(pointer);
    if (artifactSha(resolved) === previousSha) previousDir = resolved;
  }
  const heldOldDir = `/var/www/.polezno-old-${previousSha}`;
  if (!previousDir && fs.existsSync(heldOldDir) && artifactSha(heldOldDir) === previousSha) previousDir = heldOldDir;
  if (!previousDir) fail("Previous application SHA is not present in the verified acceptance rollback window.");
  const failedDir = `/var/www/.polezno-failed-${currentSha}`;
  if (fs.existsSync(failedDir)) fail("A scoped failed-app directory already exists; inspect before rollback.");
  console.log(JSON.stringify({ mode: execute ? "execute" : "dry-run", host: os.hostname(), from: currentSha, to: previousSha, previousAppPath: previousDir }, null, 2));
  if (!execute) process.exit(0);

  const runtimeEnv = { ...process.env, ...productionEnv(), NODE_ENV: "production", PORT: "3001" };
  const pm2 = (pm2Args) => run("runuser", ["-u", "deploy", "--", "pm2", ...pm2Args], { env: runtimeEnv, stdio: pm2Args[0] === "jlist" ? "pipe" : undefined });
  const assertRuntime = () => {
    const process = normalizePm2Process(JSON.parse(pm2(["jlist"])), "polezno-production");
    assertPm2Process(process, { status: "online", interpreter: productionNode, cwd: appDir });
    assertPm2PortOwnership(process, 3001, run("/usr/bin/ss", ["-ltnHp", "sport = :3001"], { cwd: "/var/www", stdio: "pipe" }));
    if (process.pid < 1) fail("PM2 reported an invalid production PID after rollback.");
  };
  pm2(["stop", "polezno-production"]);
  pm2(["delete", "polezno-production"]);
  fs.renameSync(appDir, failedDir);
  fs.renameSync(previousDir, appDir);
  try {
    pm2(["start", path.join(appDir, "node_modules/next/dist/bin/next"), "--name", "polezno-production", "--cwd", appDir, "--interpreter", productionNode, "--", "start", "--port", "3001"]);
    if (!await healthMatches(previousSha)) throw new Error(`Previous release ${previousSha} did not become healthy during the 30-second readiness window.`);
    assertRuntime();
    pm2(["save"]);
  } catch (rollbackError) {
    try { pm2(["delete", "polezno-production"]); } catch {}
    if (fs.existsSync(appDir)) fs.renameSync(appDir, previousDir);
    fs.renameSync(failedDir, appDir);
    pm2(["start", path.join(appDir, "node_modules/next/dist/bin/next"), "--name", "polezno-production", "--cwd", appDir, "--interpreter", productionNode, "--", "start", "--port", "3001"]);
    if (!await healthMatches(currentSha)) fail(`Rollback to ${previousSha} failed (${rollbackError instanceof Error ? rollbackError.message : "health verification failed"}); restoration of ${currentSha} did not become healthy during the 30-second readiness window.`);
    assertRuntime();
    throw rollbackError;
  }
  if (isSymbolicLink(pointer)) fs.unlinkSync(pointer);
  fs.rmSync(failedDir, { recursive: true, force: false });
  console.log(JSON.stringify({ status: "rollback-pass", currentSha: previousSha, appDir, databaseRestored: false, additiveSchemaPreserved: true }, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Single-directory rollback failed.");
  process.exit(1);
}
