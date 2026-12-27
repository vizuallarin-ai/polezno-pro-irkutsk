#!/usr/bin/env node
import { createHash, randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import {
  closeSync,
  copyFileSync,
  constants as fsConstants,
  createReadStream,
  createWriteStream,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  realpathSync,
  readFileSync,
  readdirSync,
  readSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import {
  acquireExclusiveReleaseLock,
  executeReleasePipeline,
  isAlreadyActive,
  isExpectedProductionProcess,
  releaseExclusiveReleaseLock,
  shouldExcludeSnapshotTableData,
  validateBackupMetadata,
  calculateMinimumStageFreeBytes,
  planReleaseArchiveTransfer,
  hasMigrationActions,
  migrationNeedsApply,
  isValidWindowsSshKeyPath,
  snapshotDataDumpArgs,
  SNAPSHOT_FINGERPRINT_VERSION,
  SNAPSHOT_SEQUENCE_OWNERSHIP_SQL,
  validateSnapshotSequenceOwnership,
  hasSnapshotFingerprintContract,
  localPgDumpCommand,
  fetchReleaseProbe,
  snapshotsHaveCompatibleContent,
  canReuseNodeRuntime,
  fingerprintLockfileBytes,
  isValidBackupId,
  nodeRuntimePath,
  validateBuildDiskSpace,
  validateReleaseTransferSpace,
  validateReleaseArtifact,
  shouldIncludeOwnerMediaImport,
} from "../lib/external-release-pipeline.mjs";
import {
  assertHotfixOptions, assertHotfixSource, assertHotfixArtifactPolicy, parseHotfixRemoteRef,
  assertHotfixBaseline, assertHotfixAfterPush, assertHotfixPushReport, assertHotfixHealthIdentity,
} from "../lib/hotfix-release-policy.mjs";
import { EXPECTED_RELEASE_MIGRATIONS } from "../lib/release-isolated-schema.mjs";
import { assertPm2PortOwnership, assertPm2Process, normalizePm2Process } from "../lib/pm2-runtime-contract.mjs";
import { containsVisibleText, hasImageWithAlt, hasReviewedOwnerPhotoCredits, resolveOwnerPhotoPhotographer } from "../lib/owner-photo-acceptance.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gitEnvironment = (() => {
  const environment = {
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "core.autocrlf",
    GIT_CONFIG_VALUE_0: "true",
  };
  const markerPath = path.join(root, ".git");
  if (!existsSync(markerPath)) return environment;
  const marker = readFileSync(markerPath, "utf8").trim();
  const match = marker.match(/^gitdir:\s*(.+)$/i);
  if (!match) return environment;

  let gitDirectory = match[1];
  const windowsPath = gitDirectory.match(/^([A-Za-z]):[\\/](.*)$/);
  if (windowsPath) {
    gitDirectory = `/mnt/${windowsPath[1].toLowerCase()}/${windowsPath[2].replaceAll("\\", "/")}`;
  }
  gitDirectory = path.resolve(gitDirectory);
  if (!existsSync(path.join(gitDirectory, "HEAD"))) {
    throw new Error("The linked worktree Git directory is not available from this Linux environment.");
  }
  return { ...environment, GIT_DIR: gitDirectory, GIT_WORK_TREE: root };
})();
const HOST = "79.174.91.110";
const HOSTNAME = "cv8301755.novalocal";
const PRODUCTION_DB = "polezno_production";
const SITE_URL = "https://xn--e1aediabqeeaegncqpq.xn--p1ai";
const REQUIRED_NODE = "v22.23.5";
const SHARED_NODE = "/var/www/polezno-shared/runtime/node-v22.23.5/bin/node";
const WINDOWS_SSH = "/mnt/c/Windows/System32/OpenSSH/ssh.exe";
const RUNTIME_SOURCE_ROOT = "/opt/node-22.23.5";
const PRODUCTION_BRANCH = "task/phase-b1-passport-experience";
const SHA_PATTERN = /^[0-9a-f]{40}$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;
const GIB = 1024 ** 3;
let verifiedWindowsSshKeyPath = null;

function parseMinimumFreeBytes(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) < 1) {
    throw new Error(`${name} must be a positive whole number of bytes.`);
  }
  return Number(raw);
}

function assertBuildStorage(artifactDirectory) {
  const windowsDMount = "/mnt/d";
  const resolvedArtifactDirectory = path.resolve(artifactDirectory);
  if (!resolvedArtifactDirectory.startsWith(`${windowsDMount}/`)) {
    throw new Error("Release artifacts must be stored on the mounted D: drive (/mnt/d).");
  }

  const requiredFreeBytes = {
    "C:": parseMinimumFreeBytes("IRKPORTAL_MIN_FREE_C_BYTES", 8 * GIB),
    "D:": parseMinimumFreeBytes("IRKPORTAL_MIN_FREE_D_BYTES", 20 * GIB),
  };
  const volumes = [
    { drive: "C:", mount: "/mnt/c" },
    { drive: "D:", mount: windowsDMount },
  ].map(({ drive, mount }) => {
    let stats;
    try { stats = statfsSync(mount); }
    catch { throw new Error(`Build disk-space preflight cannot read ${drive} mounted at ${mount}.`); }
    return { drive, mount, freeBytes: stats.bavail * stats.bsize };
  });
  validateBuildDiskSpace({ volumes, requiredFreeBytes });

  const dRealPath = realpathSync(windowsDMount);
  let existingArtifactAncestor = resolvedArtifactDirectory;
  while (!existsSync(existingArtifactAncestor)) {
    const parent = path.dirname(existingArtifactAncestor);
    if (parent === existingArtifactAncestor) throw new Error("Release artifact directory has no existing parent.");
    existingArtifactAncestor = parent;
  }
  const resolvedAncestor = realpathSync(existingArtifactAncestor);
  if (resolvedAncestor !== dRealPath && !resolvedAncestor.startsWith(`${dRealPath}${path.sep}`)) {
    throw new Error("Release artifact directory resolves outside the mounted D: drive.");
  }

  const summary = volumes.map(({ drive, freeBytes }) => `${drive} ${(freeBytes / GIB).toFixed(1)} GiB free`).join(", ");
  console.log(`Build storage preflight PASS (${summary}); artifacts target: ${resolvedArtifactDirectory}.`);
  return { volumes, artifactDirectory: resolvedArtifactDirectory };
}

function parseArgs(argv) {
  const parsed = { sha: null, execute: false, buildOnly: false, deployArtifact: false, qaArtifact: false, importOwnerMedia: false, expectedCurrentSha: null, hotfix: null, help: false };
  let shaCount = 0, baselineCount = 0, hotfixCount = 0;
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (key === "--help" || key === "-h") parsed.help = true;
    else if (key === "--sha") { shaCount += 1; parsed.sha = argv[++index] || null; }
    else if (key === "--expected-current-sha") { baselineCount += 1; parsed.expectedCurrentSha = argv[++index] || null; }
    else if (key === "--hotfix") { hotfixCount += 1; parsed.hotfix = argv[++index] || ""; }
    else if (key === "--execute") parsed.execute = true;
    else if (key === "--build-only") parsed.buildOnly = true;
    else if (key === "--deploy-artifact") parsed.deployArtifact = true;
    else if (key === "--qa-artifact") parsed.qaArtifact = true;
    else if (key === "--import-owner-media") parsed.importOwnerMedia = true;
    else throw new Error(`Unknown release option: ${key}`);
  }
  if ([parsed.buildOnly, parsed.deployArtifact, parsed.qaArtifact].filter(Boolean).length > 1) throw new Error("Choose one release mode.");
  if (hotfixCount && (hotfixCount !== 1 || shaCount !== 1 || baselineCount !== 1)) throw new Error("Hotfix requires exactly one profile, --sha and --expected-current-sha.");
  return parsed;
}

function requireLinuxRuntime() {
  if (process.platform !== "linux" || os.arch() !== "x64") throw new Error("Run this command inside the supported x64 Linux/WSL environment.");
  if (process.version !== REQUIRED_NODE) throw new Error(`External build runtime must be ${REQUIRED_NODE}.`);
  if (!existsSync(WINDOWS_SSH)) throw new Error("The previously authorized Windows OpenSSH client is unavailable in WSL.");
  const key = process.env.IRKPORTAL_SSH_KEY?.trim() || "";
  if (!isValidWindowsSshKeyPath(key)) throw new Error("IRKPORTAL_SSH_KEY must be an absolute Windows drive path (for example C:\\Users\\...\\key); key contents are never read.");
  const linuxKeyPath = run("wslpath", ["-u", key]).stdout.trim();
  if (!path.isAbsolute(linuxKeyPath) || !existsSync(linuxKeyPath) || !statSync(linuxKeyPath).isFile()) {
    throw new Error("The configured Windows SSH key path is unavailable to WSL; refusing to build or connect.");
  }
  verifiedWindowsSshKeyPath = run("wslpath", ["-w", linuxKeyPath]).stdout.trim();
  if (!isValidWindowsSshKeyPath(verifiedWindowsSshKeyPath)) throw new Error("The SSH key path could not be normalized for Windows OpenSSH.");
  const runtimeNode = path.join(RUNTIME_SOURCE_ROOT, "bin", "node");
  if (!existsSync(runtimeNode) || run(runtimeNode, ["--version"]).stdout.trim() !== REQUIRED_NODE) {
    throw new Error(`The isolated Linux build runtime at ${RUNTIME_SOURCE_ROOT} is missing or incompatible.`);
  }
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd || root,
    env: options.env || process.env,
    input: options.input,
    encoding: options.encoding ?? "utf8",
    stdio: options.stdio || "pipe",
    maxBuffer: options.maxBuffer || 128 * 1024 * 1024,
    timeout: options.timeout,
    killSignal: options.killSignal || "SIGTERM",
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) {
    const details = options.showStderr === false ? "" : String(result.stderr || "").trim();
    throw new Error(`${path.basename(command)} exited ${result.status ?? result.signal}.${details ? ` ${details}` : ""}`);
  }
  return result;
}

function git(args, options = {}) {
  return run("git", ["-c", `safe.directory=${root}`, "-c", "core.autocrlf=true", ...args], {
    ...options,
    env: { ...process.env, ...options.env, ...gitEnvironment },
  });
}

function remoteGit(args, options = {}) {
  const windowsRoot = run("wslpath", ["-w", root]).stdout.trim();
  try {
    return run("git.exe", ["-C", windowsRoot, ...args], {
      ...options,
      timeout: options.timeout || 45_000,
      env: { ...process.env, ...options.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" },
    });
  } catch (error) {
    if (error?.code === "ETIMEDOUT") {
      throw new Error(`Windows Git ${args[0]} timed out; interactive authentication is disabled.`);
    }
    throw error;
  }
}

function readHotfixRemoteSha() {
  const ref = `refs/heads/${PRODUCTION_BRANCH}`;
  return parseHotfixRemoteRef(remoteGit(["ls-remote", "origin", ref], { timeout: 20_000 }).stdout, ref);
}

function assertHotfixSourceStillExact(policy) {
  const verified = assertHotfixSource({ profile: policy.profile, expectedCurrentSha: policy.baselineSha, targetSha: policy.targetSha, sourceBranch: policy.branch, git: args => git(args, { showStderr: false }).stdout });
  if (JSON.stringify(verified) !== JSON.stringify(policy)) throw new Error("Hotfix source policy changed during the release; refusing mutation.");
}

function assertPushReadiness(expectedSha, branch, hotfixPolicy = null, liveSha = null) {
  if (hotfixPolicy) {
    const identitySha = readHotfixLiveSha();
    if (identitySha !== liveSha) throw new Error("Hotfix live identity changed during preflight; refusing release.");
    return assertHotfixBaseline(hotfixPolicy, { liveSha: identitySha, remoteSha: readHotfixRemoteSha() });
  }
  if (branch !== "task/engineering-ops-closeout-20261201") {
    throw new Error("Release source branch is not the reviewed closeout branch; refusing to build a deployment candidate.");
  }
  const ref = `refs/heads/${PRODUCTION_BRANCH}`;
  const remoteSha = remoteGit(["ls-remote", "origin", ref], { timeout: 20_000 }).stdout.trim().split(/\s+/u)[0];
  if (!remoteSha) throw new Error(`Remote release branch ${PRODUCTION_BRANCH} is unavailable before build.`);
  if (remoteSha === expectedSha) return { status: "already-pushed", remoteSha };
  remoteGit(["fetch", "origin", PRODUCTION_BRANCH], { timeout: 45_000 });
  const ancestry = git(["merge-base", "--is-ancestor", `origin/${PRODUCTION_BRANCH}`, expectedSha], { allowFailure: true, showStderr: false });
  if (ancestry.status !== 0) {
    throw new Error(`Remote release branch ${PRODUCTION_BRANCH} is not an ancestor of ${expectedSha}; refusing a non-fast-forward release.`);
  }
  return { status: "fast-forward-ready", remoteSha };
}

function assertLocalBuildPrerequisites() {
  for (const [command, args] of [
    ["pg_isready", ["-h", "127.0.0.1", "-p", "5432"]],
    ["createdb", ["--version"]],
    ["pg_restore", ["--version"]],
    ["psql", ["--version"]],
  ]) {
    try { run(command, args, { timeout: 8_000, showStderr: false }); }
    catch { throw new Error(`Local isolated-build prerequisite failed: ${command} is unavailable or not ready.`); }
  }
}

async function assertAvailableLocalPort(port) {
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(port, "127.0.0.1", () => probe.close((error) => error ? reject(error) : resolve()));
  }).catch(() => {
    throw new Error(`Isolated browser QA port ${port} is already in use or unavailable.`);
  });
}

async function assertOwnerBrowserAcceptanceReady(artifactDirectory, force = false) {
  if (!force && process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE !== "1") return;
  const port = Number(process.env.IRKPORTAL_OWNER_E2E_PORT || 3339);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("IRKPORTAL_OWNER_E2E_PORT must be a valid local TCP port.");
  await assertAvailableLocalPort(port);
  const evidenceRoot = path.resolve(process.env.IRKPORTAL_OWNER_E2E_CONTROL_ROOT || path.join(artifactDirectory, "qa-owner-browser"));
  if (evidenceRoot === root || evidenceRoot.startsWith(`${root}${path.sep}`)) {
    throw new Error("Owner browser QA evidence must remain outside the tracked worktree.");
  }
  try {
    const { chromium } = await import("playwright");
    if (!existsSync(chromium.executablePath())) throw new Error("browser executable missing");
  } catch {
    throw new Error("Owner browser QA was requested, but the existing Playwright Chromium runtime is unavailable before build.");
  }
}

const PM2_SNAPSHOT_SCRIPT = `let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const list=JSON.parse(s);const names=["polezno-production","polezno-staging"];const out=names.map(name=>{const p=list.find(x=>x.name===name);if(!p)return {name};const e=p.pm2_env||{};return {name:p.name,pid:p.pid,pm2_env:{status:e.status,restart_time:e.restart_time,exec_interpreter:e.exec_interpreter,pm_cwd:e.pm_cwd,env:{PORT:e.env?.PORT}}}});process.stdout.write(JSON.stringify(out))}catch{process.exit(2)}})`;

function normalizeRemotePm2Snapshot(serialized) {
  const processes = JSON.parse(serialized);
  return {
    production: normalizePm2Process(processes, "polezno-production"),
    staging: normalizePm2Process(processes, "polezno-staging"),
  };
}

function sshConfig() {
  const key = verifiedWindowsSshKeyPath;
  if (!key) throw new Error("The existing Windows SSH key path was not validated before release preflight.");
  const knownHosts = process.env.IRKPORTAL_KNOWN_HOSTS;
  return [
    "-i", key,
    "-o", "BatchMode=yes",
    "-o", "StrictHostKeyChecking=yes",
    "-o", "ConnectTimeout=12",
    ...(knownHosts ? ["-o", `UserKnownHostsFile=${knownHosts}`] : []),
  ];
}

function ssh(command, options = {}) {
  return run(WINDOWS_SSH, [...sshConfig(), `root@${HOST}`, command], options);
}

function remoteScript(script, options = {}) {
  return run(WINDOWS_SSH, [...sshConfig(), `root@${HOST}`, "bash -s"], { ...options, input: script });
}

function acquireReleaseLocks(localLockPath, targetSha, releaseId) {
  const local = acquireExclusiveReleaseLock(localLockPath, targetSha, releaseId);
  if (!local) return null;
  const token = randomBytes(24).toString("hex");
  const metadata = JSON.stringify({ releaseId, targetSha, host: HOSTNAME, pid: process.pid, startedAt: new Date().toISOString() });
  try {
    remoteScript(`set -eu\nlock=/var/lock/irkportal-production-release.lock\nif ! mkdir "$lock" 2>/dev/null; then metadata="$(cat "$lock/metadata" 2>/dev/null || printf 'metadata-unavailable')"; printf 'REMOTE_LOCK_HELD metadata=%s\\n' "$metadata" >&2; exit 73; fi\nprintf '%s\\n' '${token}' > "$lock/owner"\nprintf '%s\\n' '${metadata}' > "$lock/metadata"\nprintf 'REMOTE_LOCK=acquired\\n'\n`);
    return { local, remoteToken: token, releaseId, targetSha };
  } catch (error) {
    releaseExclusiveReleaseLock(local);
    throw new Error(`Could not acquire the production release lock: ${error.message}`);
  }
}

function releaseReleaseLocks(handle) {
  if (!handle) return;
  try {
    remoteScript(`set -eu\nlock=/var/lock/irkportal-production-release.lock\ntest -f "$lock/owner"\ntest "$(cat "$lock/owner")" = '${handle.remoteToken}'\nrm "$lock/metadata" "$lock/owner"\nrmdir "$lock"\n`);
  } finally {
    releaseExclusiveReleaseLock(handle.local);
  }
}

function assertCleanExactSource(expectedSha) {
  if (!SHA_PATTERN.test(expectedSha || "")) throw new Error("--sha must be a full lowercase 40-character commit SHA.");
  const head = git(["rev-parse", "HEAD"]).stdout.trim();
  if (head !== expectedSha) throw new Error(`HEAD ${head} does not match target ${expectedSha}.`);
  const status = git(["status", "--porcelain", "--untracked-files=all"]).stdout.trim();
  if (status) throw new Error("Release source worktree is not clean; no artifact will be built or deployed.");
  const branch = git(["branch", "--show-current"]).stdout.trim();
  return { sha: head, branch };
}

function readRemotePm2Snapshot() {
  const serialized = remoteScript("set -eu\nrunuser -u deploy -- pm2 jlist | /usr/bin/node -e '" + PM2_SNAPSHOT_SCRIPT + "'").stdout.trim();
  return normalizeRemotePm2Snapshot(serialized);
}

function readProductionPreflight(targetSha) {
  const script = `set -eu
test "$(hostname)" = "${HOSTNAME}"
health="$(curl -fsS --max-time 8 http://127.0.0.1:3001/api/health)"
printf 'HEALTH=%s\\n' "$health"
printf 'SYSTEM_NODE=%s\\n' "$(/usr/bin/node --version)"
prod_pid="$(runuser -u deploy -- pm2 pid polezno-production | tail -n 1)"
test -n "$prod_pid" && test "$prod_pid" != "0"
printf 'PROD_PID=%s\\n' "$prod_pid"
printf 'PROD_COMM=%s\\n' "$(cat "/proc/$prod_pid/comm")"
printf 'PROD_CWD=%s\\n' "$(readlink "/proc/$prod_pid/cwd")"
prod_port_count="$(ss -ltnH 'sport = :3001' | wc -l)"
test "$prod_port_count" = "1"
printf 'PROD_PORT_COUNT=%s\\n' "$prod_port_count"
prod_port_listener="$(ss -ltnHp 'sport = :3001')"
printf 'PROD_PORT_LISTENER=%s\\n' "$prod_port_listener"
stage_pid="$(runuser -u deploy -- pm2 pid polezno-staging | tail -n 1 || true)"
printf 'STAGE_PID=%s\\n' "\${stage_pid:-unknown}"
stage_port_count="$(ss -ltnH 'sport = :3000' | wc -l)"
printf 'STAGE_PORT_COUNT=%s\\n' "$stage_port_count"
stage_port_listener="$(ss -ltnHp 'sport = :3000')"
printf 'STAGE_PORT_LISTENER=%s\\n' "$stage_port_listener"
printf 'WWW_FREE_BYTES=%s\\n' "$(df -B1 --output=avail /var/www | tail -n 1 | tr -d ' ')"
printf 'STAGE_EXISTS=%s\\n' "$(test -e "/var/www/.polezno-stage-${targetSha}" && echo yes || echo no)"
`;
  const output = remoteScript(script).stdout;
  const values = Object.fromEntries(output.split(/\r?\n/).filter(Boolean).map((line) => {
    const separator = line.indexOf("=");
    return [line.slice(0, separator), line.slice(separator + 1)];
  }));
  const processes = readRemotePm2Snapshot();
  assertPm2Process(processes.production, { status: "online", interpreter: SHARED_NODE, cwd: "/var/www/polezno" });
  assertPm2Process(processes.staging, { status: "online" });
  assertPm2PortOwnership(processes.production, 3001, values.PROD_PORT_LISTENER || "");
  assertPm2PortOwnership(processes.staging, 3000, values.STAGE_PORT_LISTENER || "");
  if (values.PROD_PID !== String(processes.production.pid) || values.STAGE_PID !== String(processes.staging.pid)) throw new Error("PM2 and /proc PID snapshots do not match.");
  if (processes.production.restarts > 2) throw new Error("Production PM2 restart count indicates an unstable runtime.");
  const health = JSON.parse(values.HEALTH || "null");
  if (!health || health.project !== "irkportal" || health.status !== "ok" || health.database !== "up" || health.app !== "up" || !SHA_PATTERN.test(health.commitSha || "")) {
    throw new Error("Production health/identity preflight is not green.");
  }
  if (!isExpectedProductionProcess({ comm: values.PROD_COMM, cwd: values.PROD_CWD })) throw new Error("Production PM2 process does not own the canonical application directory.");
  if (Number(values.WWW_FREE_BYTES) < 1.5 * 1024 ** 3) throw new Error("Production has less than 1.5 GiB free in /var/www.");
  if (values.STAGE_PORT_COUNT !== "1") throw new Error("Staging port 3000 is not in its expected one-listener state.");
  if (values.STAGE_EXISTS !== "no") throw new Error("Exact candidate stage directory already exists; inspect it before release.");
  return {
    host: HOSTNAME,
    currentSha: health.commitSha,
    productionPid: values.PROD_PID,
    productionNode: values.SYSTEM_NODE,
    stagingPid: values.STAGE_PID,
    freeBytes: Number(values.WWW_FREE_BYTES),
    processes,
  };
}

// Staged candidate directories legitimately exist later in the pipeline. This read-only
// identity gate intentionally does not re-use the preflight's before-stage directory check.
function readHotfixLiveSha() {
  const raw = remoteScript(`set -eu\ntest "$(hostname)" = "${HOSTNAME}"\ncurl -fsS --max-time 8 http://127.0.0.1:3001/api/health\n`).stdout;
  return assertHotfixHealthIdentity(JSON.parse(raw));
}

function assertHotfixPendingDeployment(policy) {
  assertHotfixSourceStillExact(policy);
  const state = assertHotfixAfterPush(policy, { liveSha: readHotfixLiveSha(), remoteSha: readHotfixRemoteSha() });
  if (state.status === "already-active") throw new Error("Exact hotfix is already active; stop this in-progress deployment and inspect before rerunning.");
}

function remoteSnapshotSequenceOwnership() {
  const output=remoteScript(`set -euo pipefail\ntest "$(hostname)" = "${HOSTNAME}"\nrunuser -u postgres -- env PGOPTIONS='-c default_transaction_read_only=on' psql --no-psqlrc -Atq -v ON_ERROR_STOP=1 --dbname ${PRODUCTION_DB} <<'IRKPORTAL_SEQUENCE_OWNERSHIP'\n${SNAPSHOT_SEQUENCE_OWNERSHIP_SQL}\nIRKPORTAL_SEQUENCE_OWNERSHIP\n`).stdout;
  const rows=JSON.parse(output.trim());
  validateSnapshotSequenceOwnership(rows);
  return rows;
}
function restoredSnapshotSequenceOwnership(database) {
  if (!/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/.test(database)) throw new Error("Refusing sequence ownership query outside the disposable release DB.");
  const output=run("sudo",["-n","-u","postgres","env","PGOPTIONS=-c default_transaction_read_only=on","psql","--no-psqlrc","-Atq","-v","ON_ERROR_STOP=1","--dbname",database,"-c",SNAPSHOT_SEQUENCE_OWNERSHIP_SQL]).stdout;
  const rows=JSON.parse(output.trim());
  validateSnapshotSequenceOwnership(rows);
  return rows;
}
function remoteBackup(targetSha) {
  const script = `set -eu\ncd /var/www/polezno\nTARGET_RELEASE_SHA=${targetSha} EXPECTED_HOSTNAME=${HOSTNAME} bash scripts/backup-phase-a-predeploy.sh\n`;
  const output = remoteScript(script).stdout;
  const match = output.match(/PHASE_A_BACKUP_PASS id=(\d{8}T\d{6}Z) previousSha=([0-9a-f]{40}) targetSha=([0-9a-f]{40})/);
  if (!match || match[2] !== releaseState.currentSha || match[3] !== targetSha) throw new Error("Fresh production backup output did not match the preflight source and target SHA.");
  const backupId = match[1];
  const metadata = JSON.parse(ssh(`cat /var/backups/polezno/phase-a-release-metadata-${backupId}.json`).stdout);
  validateBackupMetadata({
    backup: metadata,
    expectedId: backupId,
    targetSha,
    currentSha: releaseState.currentSha,
    expectedHost: HOSTNAME,
    expectedDatabase: PRODUCTION_DB,
  });
  const sequenceOwnership = remoteSnapshotSequenceOwnership();
  const sequenceOwnershipSha256 = validateSnapshotSequenceOwnership(sequenceOwnership);
  const fingerprintScript = `set -euo pipefail\npg_dump_version="$(runuser -u postgres -- pg_dump --version)"\ndata_fingerprint="$(runuser -u postgres -- env PGOPTIONS='-c timezone=UTC' pg_dump ${snapshotDataDumpArgs(PRODUCTION_DB, sequenceOwnership).join(" ")} | sed -E '1,20{/^-- Dumped (from database|by pg_dump) version /d;}' | sha256sum | awk '{print $1}')"\nprintf 'PG_DUMP_VERSION=%s\\nDATABASE_FINGERPRINT=%s\\n' "$pg_dump_version" "$data_fingerprint"\n`;
  const fingerprintOutput = remoteScript(fingerprintScript).stdout;
  const fingerprint = Object.fromEntries(fingerprintOutput.split(/\r?\n/).filter(Boolean).map((line) => {
    const separator = line.indexOf("=");
    return [line.slice(0, separator), line.slice(separator + 1)];
  }));
  if (!/^pg_dump \(PostgreSQL\) [0-9]+(?:\.[0-9]+){1,2}(?: .+)?$/.test(fingerprint.PG_DUMP_VERSION || "") || !HASH_PATTERN.test(fingerprint.DATABASE_FINGERPRINT || "")) {
    throw new Error("Fresh production backup has no valid sanitized content fingerprint.");
  }
  if (validateSnapshotSequenceOwnership(remoteSnapshotSequenceOwnership()) !== sequenceOwnershipSha256) throw new Error("Snapshot sequence ownership changed during fingerprinting.");
  return { backupId, metadata, dataFingerprint: fingerprint.DATABASE_FINGERPRINT, pgDumpVersion: fingerprint.PG_DUMP_VERSION, fingerprintVersion: SNAPSHOT_FINGERPRINT_VERSION, sequenceOwnershipSha256 };
}

function streamRemoteFile(remotePath, localPath) {
  return new Promise((resolve, reject) => {
    const processHandle = spawn(WINDOWS_SSH, [...sshConfig(), `root@${HOST}`, `cat ${remotePath}`], { stdio: ["ignore", "pipe", "pipe"] });
    const file = createWriteStream(localPath, { mode: 0o600, flags: "wx" });
    let stderr = "";
    processHandle.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    processHandle.stdout.pipe(file);
    processHandle.on("error", reject);
    file.on("error", reject);
    processHandle.on("close", (code) => {
      if (code !== 0) reject(new Error(`SSH backup transfer failed (${code}). ${stderr.trim()}`));
      else resolve();
    });
  });
}

function getChecksum(text) {
  const match = String(text).match(/^([0-9a-f]{64})\s+/m);
  if (!match) throw new Error("Backup checksum file is malformed.");
  return match[1];
}

function pg(sql, options = {}) {
  const args = ["-n", "-u", "postgres", "psql", "--no-psqlrc", "-q", "-v", "ON_ERROR_STOP=1"];
  if (options.database) args.push("--dbname", options.database);
  return run("sudo", args, { ...options, database: undefined, input: sql });
}

function hashCommandOutput(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
    const hash = createHash("sha256");
    let stderr = "";
    let settled = false;
    child.stdout.on("data", (chunk) => hash.update(chunk));
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 4096) stderr = stderr.slice(-4096);
    });
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
    child.on("close", (code, signal) => {
      if (settled) return;
      settled = true;
      if (code !== 0) {
        reject(new Error(`${path.basename(command)} exited ${code ?? signal}.${stderr.trim() ? ` ${stderr.trim()}` : ""}`));
        return;
      }
      resolve(hash.digest("hex"));
    });
  });
}

async function fingerprintRestoredSnapshot(database) {
  const pgDump = localPgDumpCommand(process.env.IRKPORTAL_LOCAL_PG_DUMP);
  if (pgDump !== "pg_dump" && (!existsSync(pgDump) || !statSync(pgDump).isFile())) throw new Error("Local pg_dump override is unavailable.");
  const pgDumpVersion = run("sudo", ["-n", "-u", "postgres", pgDump, "--version"]).stdout.trim();
  if (!/^pg_dump \(PostgreSQL\) [0-9]+(?:\.[0-9]+){1,2}(?: .+)?$/.test(pgDumpVersion)) {
    throw new Error("Disposable snapshot cannot be fingerprinted with a recognized pg_dump version.");
  }
  const sequenceOwnership = restoredSnapshotSequenceOwnership(database);
  const sequenceOwnershipSha256 = validateSnapshotSequenceOwnership(sequenceOwnership);
  const dataFingerprint = await hashCommandOutput("bash", ["-o", "pipefail", "-c",
    `sudo -n -u postgres env PGOPTIONS='-c timezone=UTC' ${pgDump} ${snapshotDataDumpArgs(database, sequenceOwnership).join(" ")} | sed -E '1,20{/^-- Dumped (from database|by pg_dump) version /d;}'`,
  ]);
  if (validateSnapshotSequenceOwnership(restoredSnapshotSequenceOwnership(database)) !== sequenceOwnershipSha256) throw new Error("Restored sequence ownership changed during fingerprinting.");
  return { pgDumpVersion, dataFingerprint, fingerprintVersion: SNAPSHOT_FINGERPRINT_VERSION, sequenceOwnershipSha256 };
}

function restoreSnapshot(directory, backupId, onCreated = () => {}) {
  const dump = path.join(directory, `polezno_${backupId}.dump`);
  const media = path.join(directory, `polezno_media_${backupId}.tar.gz`);
  const dumpChecksum = getChecksum(readFileSync(`${dump}.sha256`, "utf8"));
  const mediaChecksum = getChecksum(readFileSync(`${media}.sha256`, "utf8"));
  if (sha256Sync(dump) !== dumpChecksum || sha256Sync(media) !== mediaChecksum) throw new Error("Downloaded production snapshot failed its SHA-256 integrity check.");
  run("pg_restore", ["--list", dump], { stdio: "ignore" });
  run("tar", ["-tzf", media], { stdio: "ignore" });

  const suffix = `${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}${randomBytes(3).toString("hex")}`.toLowerCase();
  const database = `irkportal_phase15_rel${suffix}`;
  const role = `phase15_builder_${suffix}`;
  const password = randomBytes(32).toString("hex");
  const sqlPassword = password.replaceAll("'", "''");
  pg(`CREATE ROLE ${role} LOGIN PASSWORD '${sqlPassword}';\n`);
  onCreated({ database, role });
  run("sudo", ["-n", "-u", "postgres", "createdb", "--owner", role, database]);

  const listPath = path.join(directory, "restore.list");
  const listing = run("pg_restore", ["--list", dump]).stdout;
  const sanitizedList = listing.split(/\r?\n/).map((line) => {
    const entry = line.match(/^\s*\d+;\s+\d+\s+\d+\s+TABLE DATA\s+public\s+([^\s]+)(?:\s|$)/);
    return entry && shouldExcludeSnapshotTableData(entry[1]) ? `; ${line}` : line;
  }).join("\n");
  writeFileSync(listPath, sanitizedList, { mode: 0o600, flag: "wx" });
  const disposableDatabaseEnv = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    LANG: process.env.LANG || "C.UTF-8",
    PGHOST: "127.0.0.1",
    PGPORT: "5432",
    PGDATABASE: database,
    PGUSER: role,
    PGPASSWORD: password,
    PGSSLMODE: "disable",
  };
  run("pg_restore", ["--exit-on-error", "--no-owner", "--no-acl", "--use-list", listPath, "--dbname", database, dump], {
    env: disposableDatabaseEnv,
    stdio: "inherit",
  });
  const countSql = `SELECT 'users=' || count(*) FROM users UNION ALL SELECT 'leads=' || count(*) FROM leads`;
  const piiCounts = run("psql", ["--no-psqlrc", "-q", "-v", "ON_ERROR_STOP=1", "--dbname", database, "-At", "-c", countSql], {
    env: disposableDatabaseEnv,
  }).stdout.trim();
  if (!/^users=0\nleads=0$/.test(piiCounts)) throw new Error("Sanitized build snapshot still contains user or lead rows.");
  const url = `postgresql://${encodeURIComponent(role)}:${password}@127.0.0.1:5432/${database}`;
  return { database, role, password, url, piiRows: piiCounts };
}

function sha256Sync(file) {
  const hash = createHash("sha256");
  const descriptor = openSync(file, "r");
  const buffer = Buffer.allocUnsafe(8 * 1024 * 1024);
  try {
    let bytesRead = 0;
    do {
      bytesRead = readSync(descriptor, buffer, 0, buffer.length, null);
      if (bytesRead > 0) hash.update(buffer.subarray(0, bytesRead));
    } while (bytesRead > 0);
  } finally { closeSync(descriptor); }
  return hash.digest("hex");
}

function prepareOwnerMediaPackage(expectedSha, temporaryDirectory) {
  const selectionPath = path.join(root, "docs/owner-content/owner-requirements-20261213/photo-selection.json");
  const sourceDirectory = path.join(root, "owner-content-private/ready/owner-requirements-20261213");
  const selection = JSON.parse(readFileSync(selectionPath, "utf8"));
  const assetManifest = JSON.parse(readFileSync(path.join(sourceDirectory, "asset-manifest.json"), "utf8"));
  if (!Array.isArray(selection.assets) || selection.assets.length !== 13 ||
      !Array.isArray(assetManifest.assets) || assetManifest.assets.length !== selection.assets.length ||
      selection.assets.some((asset) => /babr|09221/i.test(`${asset.id} ${asset.originalFilename} ${asset.filename}`))) {
    throw new Error("Owner photo release package is incomplete or contains an excluded frame.");
  }
  const packageDirectory = path.join(temporaryDirectory, "owner-photo-package");
  mkdirSync(packageDirectory, { recursive: true, mode: 0o700 });
  writeFileSync(path.join(packageDirectory, "photo-selection.json"), `${JSON.stringify({
    version: selection.version,
    reviewMethod: selection.reviewMethod,
    authorization: selection.authorization,
    sources: Object.fromEntries(Object.entries(selection.sources).map(([key, source]) => [key, {
      photographer: source.photographer,
      sourceName: source.sourceName,
    }])),
    assets: selection.assets,
  }, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  writeFileSync(path.join(packageDirectory, "asset-manifest.json"), `${JSON.stringify({
    version: assetManifest.version,
    assets: assetManifest.assets.map(({ id, filename, originalFilename, derivativeSha256, originalSha256, width, height, derivativeBytes }) => ({
      id,
      filename,
      originalFilename,
      derivativeSha256,
      originalSha256,
      width,
      height,
      derivativeBytes,
    })),
  }, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  writeFileSync(path.join(packageDirectory, "release-sha.txt"), expectedSha + "\n", { mode: 0o600, flag: "wx" });
  for (const asset of selection.assets) {
    if (!asset.filename.endsWith(".webp") || !/^[a-z0-9-]+$/.test(path.basename(asset.filename, ".webp"))) {
      throw new Error("Unexpected owner photo derivative name.");
    }
    const prepared = assetManifest.assets.find((entry) => entry.id === asset.id);
    if (!prepared || prepared.filename !== asset.filename || prepared.originalFilename !== asset.originalFilename) {
      throw new Error(`Owner photo derivative manifest mismatch: ${asset.id}`);
    }
    const sourceFile = path.join(sourceDirectory, asset.filename);
    if (sha256Sync(sourceFile) !== prepared.derivativeSha256) throw new Error(`Owner photo derivative checksum mismatch: ${asset.id}`);
    copyFileSync(sourceFile, path.join(packageDirectory, asset.filename));
  }
  const bundlePath = path.join(temporaryDirectory, `irkportal-owner-media-${expectedSha}.tar.gz`);
  run("tar", ["-czf", bundlePath, "-C", packageDirectory, "."]);
  return {
    bundlePath,
    directory: packageDirectory,
    sha256: sha256Sync(bundlePath),
    count: selection.assets.length,
    ids: selection.assets.map((asset) => asset.id),
  };
}

function loadOwnerMediaPackage(expectedSha, artifactDirectory, temporaryDirectory, expected) {
  if (!expected || expected.count !== 13 || !HASH_PATTERN.test(expected.packageSha256 || "")) {
    throw new Error("Verified artifact does not declare the exact owner photo package.");
  }
  const bundlePath = path.join(artifactDirectory, `irkportal-owner-media-${expectedSha}.tar.gz`);
  if (!existsSync(bundlePath) || sha256Sync(bundlePath) !== expected.packageSha256) {
    throw new Error("Owner photo package is missing or does not match the verified artifact manifest.");
  }
  const entries = run("tar", ["-tzf", bundlePath]).stdout
    .split(/\r?\n/)
    .map((entry) => entry.trim().replace(/^\.\//, "").replace(/\/$/, ""))
    .filter(Boolean);
  if (entries.some((entry) => entry.startsWith("/") || entry.split("/").includes(".."))) {
    throw new Error("Owner photo package contains an unsafe archive path.");
  }
  const directory = path.join(temporaryDirectory, "owner-photo-package");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  run("tar", ["-xzf", bundlePath, "-C", directory]);
  const selection = JSON.parse(readFileSync(path.join(directory, "photo-selection.json"), "utf8"));
  const assetManifest = JSON.parse(readFileSync(path.join(directory, "asset-manifest.json"), "utf8"));
  const filenames = selection.assets.map((asset) => asset.filename);
  const allowedEntries = new Set(["photo-selection.json", "asset-manifest.json", "release-sha.txt", ...filenames]);
  if (readFileSync(path.join(directory, "release-sha.txt"), "utf8").trim() !== expectedSha ||
      !Array.isArray(selection.assets) || selection.assets.length !== expected.count ||
      !Array.isArray(assetManifest.assets) || assetManifest.assets.length !== expected.count ||
      entries.some((entry) => !allowedEntries.has(entry)) || entries.filter((entry) => entry.endsWith(".webp")).length !== expected.count ||
      selection.assets.some((asset) => /babr|09221/i.test(`${asset.id} ${asset.originalFilename} ${asset.filename}`))) {
    throw new Error("Owner photo package contents do not match the verified artifact manifest.");
  }
  for (const asset of selection.assets) {
    const prepared = assetManifest.assets.find((entry) => entry.id === asset.id);
    const filePath = path.join(directory, asset.filename);
    if (!prepared || prepared.filename !== asset.filename || !existsSync(filePath) ||
        sha256Sync(filePath) !== prepared.derivativeSha256) {
      throw new Error(`Owner photo package derivative verification failed: ${asset.id}`);
    }
  }
  return {
    bundlePath,
    directory,
    sha256: expected.packageSha256,
    count: selection.assets.length,
    ids: selection.assets.map((asset) => asset.id),
  };
}

function prepareBuildSource(expectedSha, temporaryDirectory) {
  const sourceRoots = ["app", "components", "lib", "payload", "public", "types"];
  const rootFiles = ["eslint.config.mjs", "middleware.ts", "next.config.ts", "payload.config.ts", "package.json", "package-lock.json", "postcss.config.mjs", "tsconfig.json", "payload-types.ts"];
  const buildScripts = [
    "scripts/build-release-isolated.mjs",
    "scripts/verify-release-schema.mjs",
    "scripts/import-owner-requirements-media.mjs",
    "scripts/cms-owner-browser-session.mjs",
    "scripts/test-passport-owner-cms.mjs",
    "scripts/write-release-identity.mjs",
    "scripts/push-db-schema.mjs",
    "scripts/verify-lexical-payload-api.mjs",
    "scripts/migrate-owner-experience.mjs",
    "scripts/migrations/admin-f-prod-to-target.sql",
    "scripts/release-external.mjs",
    "scripts/deploy-single-directory.mjs",
    "scripts/rollback-single-directory-production.mjs",
    "lib/pm2-runtime-contract.mjs",
    "tests/pm2-runtime-contract.test.mjs",
    "tests/analytics-events-queue.test.ts",
  ];
  const buildData = [
    "docs/owner-content/licensed-city-media/manifest.json",
    "docs/owner-content/licensed-city-media/art-direction.json",
  ];
  const tracked = new Set(git(["ls-tree", "-r", "--name-only", expectedSha]).stdout.split(/\r?\n/));
  const sourcePaths = [...sourceRoots, ...rootFiles, ...buildScripts, ...buildData]
    .filter((entry) => tracked.has(entry) || [...tracked].some((file) => file.startsWith(`${entry}/`)));
  if (!sourcePaths.includes("package.json") || !sourcePaths.includes("package-lock.json")) {
    throw new Error("The exact source archive is missing the package manifest or lockfile.");
  }
  if (!sourcePaths.includes("scripts/verify-release-schema.mjs")) {
    throw new Error("The exact source archive is missing the canonical schema verifier.");
  }
  const archive = path.join(temporaryDirectory, "candidate-source.tar");
  git(["archive", "--format=tar", "--output", archive, expectedSha, "--", ...sourcePaths]);
  const buildRoot = path.join(temporaryDirectory, "source");
  mkdirSync(buildRoot, { recursive: true, mode: 0o700 });
  run("tar", ["-xf", archive, "-C", buildRoot]);
  return buildRoot;
}

function createBuildEnvironment() {
  return {
    PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH || "/usr/bin:/bin"}`,
    HOME: process.env.HOME,
    LANG: process.env.LANG || "C.UTF-8",
    NPM_CONFIG_USERCONFIG: "/dev/null",
    NPM_CONFIG_CACHE: process.env.NPM_CONFIG_CACHE || path.join(os.homedir(), ".npm"),
    CI: "1",
    NEXT_TELEMETRY_DISABLED: "1",
  };
}

function installBuildDependencies(buildRoot, installEnv = createBuildEnvironment()) {
  run("npm", ["ci", "--include=dev", "--no-audit", "--no-fund"], { cwd: buildRoot, env: installEnv, stdio: "inherit" });
  return installEnv;
}

function runBuild(buildDatabaseUrl, buildRoot, expectedSha, ownerMediaPackage, mediaArchive) {
  assertBuildStorage(process.env.IRKPORTAL_ARTIFACT_DIR || path.join("/mnt/d", "AI_WORKSPACE", "Artifacts", "irkportal-releases"));
  const installEnv = installBuildDependencies(buildRoot);
  if (ownerMediaPackage) {
    run("node_modules/esbuild/bin/esbuild", [
      "scripts/import-owner-requirements-media.mjs",
      "--bundle",
      "--platform=node",
      "--format=esm",
      "--packages=external",
      "--tsconfig=tsconfig.json",
      "--outfile=scripts/owner-photo-import.bundle.mjs",
    ], { cwd: buildRoot, env: installEnv, stdio: "inherit" });
  }
  run("node_modules/esbuild/bin/esbuild", [
    "scripts/migrate-owner-experience.mjs",
    "--bundle",
    "--platform=node",
    "--format=esm",
    "--packages=external",
    "--outfile=scripts/migrate-owner-experience.bundle.mjs",
  ], { cwd: buildRoot, env: installEnv, stdio: "inherit" });
  mkdirSync(path.join(buildRoot, "public/media"), { recursive: true });
  run("npm", ["run", "lint", "--", "scripts/release-external.mjs", "scripts/deploy-single-directory.mjs", "scripts/rollback-single-directory-production.mjs", "scripts/migrate-owner-experience.mjs", "lib/pm2-runtime-contract.mjs", "tests/pm2-runtime-contract.test.mjs"], { cwd: buildRoot, env: installEnv, stdio: "inherit" });
  const migrationReports = rehearseOwnerExperienceMigration(buildDatabaseUrl, buildRoot);
  console.log(`Owner-experience migration rehearsal PASS (${migrationReports.applied.migrations.length} migrations; dry-run, apply, idempotency; only verified Places and passport media initialization may add rows).`);
  run("npm", ["run", "typecheck"], {
    cwd: buildRoot,
    env: { ...installEnv, PHASE15_DISPOSABLE_DATABASE_URL: buildDatabaseUrl, PHASE15_PAYLOAD_SECRET: randomBytes(32).toString("hex") },
    stdio: "inherit",
  });
  run("npm", ["run", "test:analytics-events"], {
    cwd: buildRoot,
    env: installEnv,
    stdio: "inherit",
  });
  run("npm", ["run", "test:lexical-payload-api"], {
    cwd: buildRoot,
    env: {
      ...installEnv,
      PHASE15_DISPOSABLE_DATABASE_URL: buildDatabaseUrl,
      PHASE15_PAYLOAD_SECRET: randomBytes(32).toString("hex"),
    },
    stdio: "inherit",
  });
  if (ownerMediaPackage) {
    const expectedDatabase = new URL(buildDatabaseUrl).pathname.replace(/^\//, "");
    const importEnvironment = {
      ...installEnv,
      DATABASE_URL: buildDatabaseUrl,
      PAYLOAD_SECRET: randomBytes(32).toString("hex"),
      PAYLOAD_ROOT: buildRoot,
      NODE_ENV: "production",
      NEXT_PUBLIC_SERVER_URL: SITE_URL,
      PHASE15_DB_POOL_MAX: "4",
    };
    const runImport = (apply) => {
      const output = run(process.execPath, [
        "--import", "tsx/esm",
        "scripts/import-owner-requirements-media.mjs",
        "--target", "rehearsal",
        "--expected-database", expectedDatabase,
        "--release-sha", expectedSha,
        "--assets-dir", ownerMediaPackage.directory,
        "--selection", path.join(ownerMediaPackage.directory, "photo-selection.json"),
        ...(apply ? ["--apply"] : []),
      ], { cwd: buildRoot, env: importEnvironment });
      return parseOwnerMediaReport(output.stdout);
    };
    const beforeImport = runImport(false);
    if (beforeImport.mode !== "dry-run" || beforeImport.itemCount !== ownerMediaPackage.count) {
      throw new Error("Owner photo CMS rehearsal dry-run did not match the approved 13-item package.");
    }
    const rehearsalImport = runImport(true);
    if (rehearsalImport.mode !== "apply" || rehearsalImport.itemCount !== ownerMediaPackage.count) {
      throw new Error("Owner photo CMS rehearsal import did not apply the complete package.");
    }
    const afterImport = runImport(false);
    if (afterImport.mode !== "dry-run" || afterImport.created !== 0) {
      throw new Error("Owner photo CMS rehearsal is not idempotent after apply.");
    }
    console.log(`Owner photo CMS rehearsal PASS (${ownerMediaPackage.count} assets; dry-run, apply, idempotency).`);
  }
  const env = {
    ...installEnv,
    PHASE15_DISPOSABLE_DATABASE_URL: buildDatabaseUrl,
    PHASE15_PAYLOAD_SECRET: randomBytes(32).toString("hex"),
    NEXT_PUBLIC_SERVER_URL: SITE_URL,
  };
  run("npm", ["run", "build:release:isolated"], {
    cwd: buildRoot,
    env: { ...env, IRKPORTAL_RELEASE_SHA: expectedSha, IRKPORTAL_BUILD_SOURCE: "git-archive" },
    stdio: "inherit",
  });
  const status = git(["status", "--porcelain", "--untracked-files=all"]).stdout.trim();
  if (status) throw new Error("The exact source checkout changed during type generation/build.");
}

function runOwnerBrowserAcceptance(buildDatabaseUrl, buildRoot, expectedSha, mediaArchive, ownerMediaPackage, artifactDirectory) {
  if (process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE !== "1") return { status: "not-requested" };
  const port = Number(process.env.IRKPORTAL_OWNER_E2E_PORT || 3339);
  const revalidateSecret = randomBytes(32).toString("hex");
  run(process.execPath, ["--import", "tsx/esm", "scripts/cms-owner-browser-session.mjs"], {
    cwd: buildRoot,
    env: {
      PATH: nodeRuntimePath(process.execPath, process.env.PATH || "/usr/bin:/bin"),
      HOME: process.env.HOME,
      LANG: process.env.LANG || "C.UTF-8",
      NPM_CONFIG_USERCONFIG: "/dev/null",
      NPM_CONFIG_CACHE: process.env.NPM_CONFIG_CACHE || path.join(os.homedir(), ".npm"),
      CI: "1",
      NEXT_TELEMETRY_DISABLED: "1",
      DATABASE_URL: buildDatabaseUrl,
      PAYLOAD_SECRET: randomBytes(32).toString("hex"),
      REVALIDATE_SECRET: revalidateSecret,
      PAYLOAD_ROOT: buildRoot,
      NODE_ENV: "production",
      NEXT_PUBLIC_SERVER_URL: `http://127.0.0.1:${port}`,
      REVALIDATE_BASE_URL: `http://127.0.0.1:${port}`,
      IRKPORTAL_RELEASE_SHA: expectedSha,
      IRKPORTAL_OWNER_E2E_CONTROL_ROOT: process.env.IRKPORTAL_OWNER_E2E_CONTROL_ROOT || path.join(artifactDirectory, "qa-owner-browser"),
      IRKPORTAL_OWNER_E2E_MEDIA_ARCHIVE: mediaArchive,
      ...(ownerMediaPackage ? { IRKPORTAL_OWNER_E2E_MEDIA_PACKAGE: ownerMediaPackage.directory } : {}),
      IRKPORTAL_OWNER_E2E_PORT: String(port),
    },
    stdio: "inherit",
    timeout: 30 * 60 * 1000,
  });
  return { status: "pass", test: "test-passport-owner-cms.mjs" };
}

function assertNoSensitiveArtifactPaths(rootPath) {
  const forbiddenTopLevel = new Set([".git", "tests", ".codex", ".cursor", "owner-content-private"]);
  const sensitiveFile = /^(?:\.env(?:\..*)?|.*\.(?:dump|pem|key|sqlite|db))$/i;
  const walk = (directory, relative = "") => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const rel = path.posix.join(relative, entry.name);
      if (!relative && forbiddenTopLevel.has(entry.name)) throw new Error(`Release artifact includes a forbidden top-level path: ${rel}`);
      if (!rel.startsWith("node_modules/") && sensitiveFile.test(entry.name)) throw new Error(`Release artifact includes a sensitive filename: ${rel}`);
      if (entry.isDirectory()) walk(path.join(directory, entry.name), rel);
    }
  };
  walk(rootPath);
  const docsDirectory = path.join(rootPath, "docs");
  if (existsSync(docsDirectory)) {
    const allowed = new Set(["owner-content/licensed-city-media/manifest.json", "owner-content/licensed-city-media/art-direction.json"]);
    const checkDocs = (directory, relative = "") => {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const rel = path.posix.join(relative, entry.name);
        if (entry.isDirectory()) checkDocs(path.join(directory, entry.name), rel);
        else if (!allowed.has(rel)) throw new Error(`Release artifact includes non-runtime documentation: docs/${rel}`);
      }
    };
    checkDocs(docsDirectory);
  }
}

function directoryBytes(rootPath) {
  let total = 0;
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) total += statSync(full).size;
    }
  };
  walk(rootPath);
  return total;
}

function directoryFingerprint(rootPath) {
  const entries = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const info = lstatSync(full);
        const relative = path.relative(rootPath, full).split(path.sep).join("/");
        entries.push(`${relative}\t${(info.mode & 0o777).toString(8)}\t${info.size}\t${sha256Sync(full)}\n`);
      }
    }
  };
  walk(rootPath);
  entries.sort();
  const fingerprint = createHash("sha256");
  for (const entry of entries) fingerprint.update(entry);
  return fingerprint.digest("hex");
}

function validateMediaReferences(buildOutput, mediaArchive, ...rehearsalMediaDirectories) {
  const mediaFiles = new Set(run("tar", ["-tzf", mediaArchive]).stdout.split(/\r?\n/).map((item) => item.trim().split("/").at(-1)).filter(Boolean));
  for (const rehearsalMediaDirectory of rehearsalMediaDirectories) {
    if (rehearsalMediaDirectory && existsSync(rehearsalMediaDirectory)) {
      for (const filename of readdirSync(rehearsalMediaDirectory)) mediaFiles.add(filename);
    }
  }
  const references = new Set();
  const roots = [path.join(buildOutput, "server", "app"), path.join(buildOutput, "server", "pages")].filter(existsSync);
  const scan = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) scan(full);
      else if (/\.(?:html|json|txt|rsc|body)$/i.test(entry.name)) {
        const content = readFileSync(full, "utf8");
        for (const match of content.matchAll(/api\/media\/file\/([^?\/#"'<>\s\\]+)/g)) {
          try { references.add(decodeURIComponent(match[1])); } catch { references.add(match[1]); }
        }
      }
    }
  };
  for (const directory of roots) scan(directory);
  const missing = [...references].filter((filename) => !mediaFiles.has(filename));
  if (missing.length) throw new Error(`Build references ${missing.length} media file(s) absent from the production media backup.`);
  return { checkedReferences: references.size, missing: 0 };
}

function createArtifact(expectedSha, backup, tempDirectory, mediaArchive, buildRoot, ownerMediaPackage, hotfixPolicy = null) {
  const identityPath = path.join(buildRoot, ".next", "release-identity.json");
  const identity = JSON.parse(readFileSync(identityPath, "utf8"));
  const lockHash = fingerprintLockfileBytes(readFileSync(path.join(buildRoot, "package-lock.json")));
  const runtimeVersion = run(path.join(RUNTIME_SOURCE_ROOT, "bin", "node"), ["--version"]).stdout.trim();
  if (runtimeVersion !== REQUIRED_NODE) throw new Error("The isolated release build runtime is incompatible.");
  const runtimeFingerprint = directoryFingerprint(RUNTIME_SOURCE_ROOT);
  const sourceRoots = ["app", "components", "lib", "payload", "public", "types"];
  const rootFiles = ["ecosystem.production.cjs", "middleware.ts", "next.config.ts", "payload.config.ts", "package.json", "package-lock.json", "postcss.config.mjs", "tsconfig.json", "payload-types.ts"];
  const operationalScripts = [
    "scripts/backup-db.sh", "scripts/backup-media.sh", "scripts/backup-phase-a-predeploy.sh",
    "scripts/check-prod-health.mjs", "scripts/cleanup-single-directory-production.mjs",
    "scripts/deploy-single-directory.mjs", "scripts/release-smoke.mjs",
    "scripts/rollback-single-directory-production.mjs", "scripts/write-release-identity.mjs",
    "scripts/migrate-owner-experience.mjs",
    "scripts/drain-owner-push.mjs",
  ];
  const tracked = new Set(git(["ls-tree", "-r", "--name-only", expectedSha]).stdout.split(/\r?\n/));
  const sourcePaths = [...sourceRoots, ...rootFiles, ...operationalScripts, "docs/owner-content/licensed-city-media/manifest.json", "docs/owner-content/licensed-city-media/art-direction.json"]
    .filter((entry) => tracked.has(entry) || [...tracked].some((file) => file.startsWith(`${entry}/`)));
  const sourceArchive = path.join(tempDirectory, "tracked-source.tar");
  git(["archive", "--format=tar", "--output", sourceArchive, expectedSha, "--", ...sourcePaths]);
  const artifactRoot = path.join(tempDirectory, "artifact");
  mkdirSync(artifactRoot, { recursive: true, mode: 0o700 });
  run("tar", ["-xf", sourceArchive, "-C", artifactRoot]);
  if (ownerMediaPackage) {
    writeFileSync(
      path.join(artifactRoot, "scripts/owner-photo-import.bundle.mjs"),
      readFileSync(path.join(buildRoot, "scripts/owner-photo-import.bundle.mjs")),
      { mode: 0o600, flag: "wx" },
    );
  }
  run("cp", ["-a", path.join(buildRoot, ".next"), artifactRoot]);
  run("cp", ["-a", path.join(buildRoot, "node_modules"), artifactRoot]);
  run("cp", ["-a", path.join(buildRoot, "scripts/migrate-owner-experience.bundle.mjs"), path.join(artifactRoot, "scripts")]);
  rmSync(path.join(artifactRoot, ".next", "cache"), { recursive: true, force: true });
  run("npm", ["prune", "--omit=dev", "--no-audit", "--no-fund"], {
    cwd: artifactRoot,
    env: {
      PATH: nodeRuntimePath(process.execPath, process.env.PATH || "/usr/bin:/bin"),
      HOME: process.env.HOME,
      LANG: process.env.LANG || "C.UTF-8",
      NPM_CONFIG_USERCONFIG: "/dev/null",
      NPM_CONFIG_CACHE: process.env.NPM_CONFIG_CACHE || path.join(os.homedir(), ".npm"),
      CI: "1",
    },
    stdio: "inherit",
  });
  writeFileSync(path.join(artifactRoot, ".phase-a-source-sha"), `${expectedSha}\n`, { flag: "wx", mode: 0o644 });
  assertNoSensitiveArtifactPaths(artifactRoot);
  const mediaCheck = validateMediaReferences(
    path.join(artifactRoot, ".next"),
    mediaArchive,
    path.join(buildRoot, "public/media"),
    ownerMediaPackage?.directory,
  );
  const bundlePath = path.join(tempDirectory, `irkportal-${expectedSha}.tar.gz`);
  run("tar", ["-czf", bundlePath, "-C", artifactRoot, "."]);
  const bundleSha256 = sha256Sync(bundlePath);
  validateReleaseArtifact({ expectedSha, identity, expectedChecksum: bundleSha256, actualChecksum: sha256Sync(bundlePath) });
  const manifest = {
    schemaVersion: 4,
    project: "irkportal",
    commitSha: expectedSha,
    buildTimestamp: identity.buildTimestamp,
    nodeVersion: runtimeVersion,
    runtimeFingerprint,
    platform: process.platform,
    architecture: os.arch(),
    buildStatus: "PASS",
    lockfileSha256: lockHash,
    artifactSha256: bundleSha256,
    artifactBytes: statSync(bundlePath).size,
    artifactExpandedBytes: directoryBytes(artifactRoot),
    runtimeBytes: directoryBytes(RUNTIME_SOURCE_ROOT),
    sourceSnapshot: {
      backupId: backup.backupId,
      productionSha: backup.metadata.previousProductionSha,
      database: PRODUCTION_DB,
      pgDumpVersion: backup.pgDumpVersion,
      dataFingerprint: backup.dataFingerprint,
      fingerprintVersion: backup.fingerprintVersion,
      sequenceOwnershipSha256: backup.sequenceOwnershipSha256,
    },
    ...(hotfixPolicy ? { hotfix: hotfixPolicy } : {}),
    mediaReferences: mediaCheck,
    browserAcceptance: {
      status: process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE === "1" ? "pending" : "not-requested",
    },
    ...(ownerMediaPackage ? { ownerMedia: { count: ownerMediaPackage.count, packageSha256: ownerMediaPackage.sha256 } } : {}),
  };
  assertHotfixArtifactPolicy(manifest, hotfixPolicy);
  const manifestPath = `${bundlePath}.manifest.json`;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  return { bundlePath, manifestPath, artifactRoot, manifest };
}

function readVerifiedArtifact(expectedSha, artifactDirectory) {
  const bundlePath = path.join(artifactDirectory, `irkportal-${expectedSha}.tar.gz`);
  const manifestPath = `${bundlePath}.manifest.json`;
  const manifestStat = lstatSync(manifestPath);
  const bundleStat = lstatSync(bundlePath);
  if (!manifestStat.isFile() || manifestStat.isSymbolicLink() || !bundleStat.isFile() || bundleStat.isSymbolicLink()) {
    throw new Error("Release artifact and manifest must be regular local files, not links.");
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const sourceSnapshot = manifest.sourceSnapshot;
  if (
    manifest.schemaVersion !== 4 || manifest.project !== "irkportal" ||
    manifest.commitSha !== expectedSha || manifest.buildStatus !== "PASS" ||
    manifest.platform !== "linux" || manifest.architecture !== "x64" ||
    manifest.nodeVersion !== REQUIRED_NODE || !HASH_PATTERN.test(manifest.runtimeFingerprint || "") ||
    !HASH_PATTERN.test(manifest.lockfileSha256 || "") ||
    manifest.lockfileSha256 !== fingerprintLockfileBytes(readFileSync(path.join(root, "package-lock.json"))) ||
    !HASH_PATTERN.test(manifest.artifactSha256 || "") ||
    !Number.isSafeInteger(manifest.artifactBytes) || manifest.artifactBytes < 1 ||
    !Number.isSafeInteger(manifest.artifactExpandedBytes) || manifest.artifactExpandedBytes < 1 ||
    !Number.isSafeInteger(manifest.runtimeBytes) || manifest.runtimeBytes < 1 ||
    bundleStat.size !== manifest.artifactBytes || sha256Sync(bundlePath) !== manifest.artifactSha256 ||
    !isValidBackupId(sourceSnapshot?.backupId) || !SHA_PATTERN.test(sourceSnapshot?.productionSha || "") ||
    sourceSnapshot?.database !== PRODUCTION_DB || !hasSnapshotFingerprintContract(sourceSnapshot) ||
    !HASH_PATTERN.test(sourceSnapshot?.dataFingerprint || "") ||
    !/^pg_dump \(PostgreSQL\) [0-9]+(?:\.[0-9]+){1,2}(?: .+)?$/.test(sourceSnapshot?.pgDumpVersion || "") ||
    !["not-requested", "pending", "pass", "failed"].includes(manifest.browserAcceptance?.status)
  ) {
    throw new Error("Release artifact manifest, source snapshot, runtime identity, size, or checksum is invalid for this exact source.");
  }
  return { bundlePath, manifestPath, manifest };
}

function persistVerifiedArtifactFile(sourcePath, destinationPath, expectedSha256) {
  if (existsSync(destinationPath)) {
    const existing = lstatSync(destinationPath);
    if (!existing.isFile() || existing.isSymbolicLink() || sha256Sync(destinationPath) !== expectedSha256) {
      throw new Error(`An existing release artifact path conflicts with the verified SHA-256: ${path.basename(destinationPath)}.`);
    }
    return "reused";
  }
  try {
    copyFileSync(sourcePath, destinationPath, fsConstants.COPYFILE_EXCL);
  } catch (error) {
    if (error?.code !== "EEXIST") throw error;
    return persistVerifiedArtifactFile(sourcePath, destinationPath, expectedSha256);
  }
  if (sha256Sync(destinationPath) !== expectedSha256) {
    throw new Error(`Copied release artifact failed its SHA-256 verification: ${path.basename(destinationPath)}.`);
  }
  return "copied";
}

function updateArtifactManifest(artifact, artifactDirectory) {
  const serialized = `${JSON.stringify(artifact.manifest, null, 2)}\n`;
  const expectedIdentity = (existingPath) => {
    if (!existsSync(existingPath)) return;
    const info = lstatSync(existingPath);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error("Refusing to replace a non-regular release manifest path.");
    const existing = JSON.parse(readFileSync(existingPath, "utf8"));
    if (existing.commitSha !== artifact.manifest.commitSha || existing.artifactSha256 !== artifact.manifest.artifactSha256) {
      throw new Error("Refusing to update a manifest that belongs to a different exact release artifact.");
    }
  };
  const replaceAtomically = (destination, content) => {
    expectedIdentity(destination);
    const temporary = `${destination}.${randomBytes(6).toString("hex")}.tmp`;
    writeFileSync(temporary, content, { mode: 0o600, flag: "wx" });
    try { renameSync(temporary, destination); }
    catch (error) { rmSync(temporary, { force: true }); throw error; }
  };
  replaceAtomically(artifact.manifestPath, serialized);
  replaceAtomically(path.join(artifactDirectory, path.basename(artifact.manifestPath)), serialized);
}

function recordArtifactQaResult(artifact, artifactDirectory, result) {
  artifact.manifest.browserAcceptance = {
    status: result.status,
    test: result.test || "test-passport-owner-cms.mjs",
    completedAt: new Date().toISOString(),
  };
  updateArtifactManifest(artifact, artifactDirectory);
}

async function rerunArtifactBrowserAcceptance(expectedSha, artifactDirectory, artifact) {
  const sourceSnapshot = artifact.manifest.sourceSnapshot;
  const temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), `irkportal-release-qa-${expectedSha}-`));
  let snapshot = null;
  try {
    const remoteBase = "/var/backups/polezno";
    const names = [
      `polezno_${sourceSnapshot.backupId}.dump`,
      `polezno_${sourceSnapshot.backupId}.dump.sha256`,
      `polezno_media_${sourceSnapshot.backupId}.tar.gz`,
      `polezno_media_${sourceSnapshot.backupId}.tar.gz.sha256`,
    ];
    await Promise.all(names.map((name) => streamRemoteFile(`${remoteBase}/${name}`, path.join(temporaryDirectory, name))));
    snapshot = restoreSnapshot(temporaryDirectory, sourceSnapshot.backupId);
    const restoredSnapshotFingerprint = await fingerprintRestoredSnapshot(snapshot.database);
    if (!snapshotsHaveCompatibleContent(sourceSnapshot, restoredSnapshotFingerprint)) {
      throw new Error("Restored QA database content does not match the verified artifact source snapshot.");
    }
    const buildRoot = prepareBuildSource(expectedSha, temporaryDirectory);
    const installEnv = installBuildDependencies(buildRoot);
    const archiveEntries = run("tar", ["-tzf", artifact.bundlePath]).stdout.split(/\r?\n/u).filter(Boolean);
    const normalizedEntries = archiveEntries.map((entry) => entry.replace(/^\.\//u, "").replace(/\/$/u, ""));
    if (archiveEntries.some((entry) => path.posix.isAbsolute(entry) || entry.split(/[\\/]/u).includes("..")) ||
        !normalizedEntries.includes(".next/release-identity.json")) {
      throw new Error("Verified release archive has an unsafe path or is missing its exact build identity.");
    }
    const nextArchivePath = archiveEntries.some((entry) => entry.startsWith("./.next/")) ? "./.next" : ".next";
    run("tar", ["-xzf", artifact.bundlePath, "-C", buildRoot, "--no-same-owner", "--no-same-permissions", nextArchivePath]);
    const identity = JSON.parse(readFileSync(path.join(buildRoot, ".next", "release-identity.json"), "utf8"));
    if (identity.commitSha !== expectedSha || identity.worktreeDirty !== false) {
      throw new Error("Reused build output does not match the exact clean artifact source SHA.");
    }
    const mediaArchive = path.join(temporaryDirectory, `polezno_media_${sourceSnapshot.backupId}.tar.gz`);
    const includeOwnerMedia = shouldIncludeOwnerMediaImport({
      requested: cli.importOwnerMedia,
      manifestHasOwnerMedia: Boolean(artifact.manifest.ownerMedia),
    });
    const ownerMediaPackage = includeOwnerMedia
      ? loadOwnerMediaPackage(expectedSha, artifactDirectory, temporaryDirectory, artifact.manifest.ownerMedia)
      : null;
    const result = runOwnerBrowserAcceptance(snapshot.url, buildRoot, expectedSha, mediaArchive, ownerMediaPackage, artifactDirectory);
    recordArtifactQaResult(artifact, artifactDirectory, result);
    console.log(JSON.stringify({ event: "artifact-qa-pass", targetSha: expectedSha, backupId: sourceSnapshot.backupId, result: result.status }));
    return result;
  } catch (error) {
    try { recordArtifactQaResult(artifact, artifactDirectory, { status: "failed" }); }
    catch (manifestError) {
      console.error(`QA failure was not recorded in the artifact manifest: ${manifestError instanceof Error ? manifestError.message : "manifest update failed"}`);
    }
    throw error;
  } finally {
    cleanRehearsal(snapshot, temporaryDirectory);
  }
}

function pushExactCommit(expectedSha, branch, hotfixPolicy = null) {
  if (hotfixPolicy) {
    assertHotfixSourceStillExact(hotfixPolicy);
    // This is under the existing production release lock in hotfix mode.
    const current = readProductionPreflight(expectedSha);
    const ready = assertPushReadiness(expectedSha, branch, hotfixPolicy, current.currentSha);
    if (ready.status === "already-active") return { status: "already-pushed", remoteSha: expectedSha };
    const ref = `refs/heads/${PRODUCTION_BRANCH}`;
    // Repeat exact remote/live agreement immediately before the ordinary non-force push.
    assertHotfixBaseline(hotfixPolicy, { liveSha: current.currentSha, remoteSha: readHotfixRemoteSha() });
    const pushed = remoteGit(["-c", "core.abbrev=40", "push", "--porcelain", "origin", `${expectedSha}:${ref}`], { timeout: 45_000 });
    assertHotfixPushReport(pushed.stdout, ref, hotfixPolicy, value => git(["rev-parse", "--verify", `${value}^{commit}`], { showStderr: false }).stdout.trim());
    const verified = readHotfixRemoteSha();
    if (verified !== expectedSha) throw new Error("Hotfix remote SHA drift after push; stop before deployment, no automatic recovery.");
    return { status: "pushed", remoteSha: verified };
  }
  if (branch !== "task/engineering-ops-closeout-20261201") throw new Error("Push is limited to the reviewed closeout branch.");
  const ref = `refs/heads/${PRODUCTION_BRANCH}`;
  const remote = remoteGit(["ls-remote", "origin", ref], { timeout: 20_000 }).stdout.trim().split(/\s+/)[0];
  if (remote === expectedSha) return { status: "already-pushed", remoteSha: remote };
  remoteGit(["fetch", "origin", PRODUCTION_BRANCH], { timeout: 45_000 });
  const isAncestor = git(["merge-base", "--is-ancestor", `origin/${PRODUCTION_BRANCH}`, expectedSha], { showStderr: false });
  if (isAncestor.status !== 0) throw new Error("The approved target branch advanced independently; refusing a non-fast-forward push.");
  remoteGit(["push", "origin", `${expectedSha}:${ref}`], { timeout: 45_000 });
  const verified = remoteGit(["ls-remote", "origin", ref], { timeout: 20_000 }).stdout.trim().split(/\s+/)[0];
  if (verified !== expectedSha) throw new Error("Remote branch does not resolve to the exact release SHA after push.");
  return { status: "pushed", remoteSha: verified };
}

function streamToRemoteFile(localPath, remotePath, { offset = 0, releaseId, targetSha, label = "archive" } = {}) {
  return new Promise((resolve, reject) => {
    const totalBytes = statSync(localPath).size;
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > totalBytes) {
      reject(new Error(`${label} transfer resume offset is invalid.`));
      return;
    }
    const remainingBytes = totalBytes - offset;
    const redirection = offset > 0 ? ">>" : ">";
    const processHandle = spawn(WINDOWS_SSH, [...sshConfig(), `root@${HOST}`, `cat ${redirection} ${remotePath}`], { stdio: ["pipe", "ignore", "pipe"] });
    let stderr = "";
    let sentBytes = 0;
    let lastProgress = 0;
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      processHandle.kill();
      reject(error);
    };
    processHandle.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    const input = createReadStream(localPath, offset > 0 ? { start: offset } : undefined);
    input.on("data", (chunk) => {
      sentBytes += chunk.length;
      const progress = remainingBytes === 0 ? 100 : Math.floor((sentBytes / remainingBytes) * 100);
      const rounded = Math.floor(progress / 10) * 10;
      if (rounded >= lastProgress + 10 || progress === 100) {
        lastProgress = rounded;
        console.log(JSON.stringify({ event: "transfer-progress", releaseId, targetSha, file: label, percent: Math.min(100, progress), sentBytes, totalBytes }));
      }
    });
    input.on("error", fail);
    processHandle.stdin.on("error", fail);
    processHandle.on("error", fail);
    processHandle.on("close", (code) => {
      if (settled) return;
      settled = true;
      if (code === 0) resolve({ sentBytes, totalBytes, resumedAt: offset });
      else reject(new Error(`${label} SSH transfer failed (exit ${code}). ${stderr.trim() || "remote stream did not complete"}`));
    });
    input.pipe(processHandle.stdin);
  });
}

function sha256FilePrefix(filePath, length) {
  if (!Number.isSafeInteger(length) || length < 0 || length > statSync(filePath).size) throw new Error("Release transfer prefix length is invalid.");
  const hash = createHash("sha256");
  if (length === 0) return hash.digest("hex");
  const descriptor = openSync(filePath, "r");
  const buffer = Buffer.allocUnsafe(Math.min(8 * 1024 * 1024, length));
  try {
    let remaining = length;
    let position = 0;
    while (remaining > 0) {
      const read = readSync(descriptor, buffer, 0, Math.min(buffer.length, remaining), position);
      if (read <= 0) throw new Error("Could not read the exact release transfer prefix.");
      hash.update(buffer.subarray(0, read));
      remaining -= read;
      position += read;
    }
  } finally { closeSync(descriptor); }
  return hash.digest("hex");
}

function remoteRuntimeFingerprintFunction() {
  return [
    'fingerprint_runtime() { root="$1"; ( cd "$root"; find . -type f -print0 | LC_ALL=C sort -z | while IFS= read -r -d "" file; do mode="$(stat -c "%a" "$file")"; size="$(stat -c "%s" "$file")"; digest="$(sha256sum "$file" | awk \'{print $1}\')"; relative="$(printf "%s" "$file" | sed "s#^\\\\./##")"; printf "%s\\\\t%s\\\\t%s\\\\t%s\\\\n" "$relative" "$mode" "$size" "$digest"; done | sha256sum | awk \'{print $1}\' ); }',
  ].join("\n");
}

function remoteStageProbeScript({ expectedSha, lockToken, fileEntries, preflightChecks = [] }) {
  const lines = [
    "set -euo pipefail",
    `test "$(hostname)" = "${HOSTNAME}"`,
    "lock=/var/lock/irkportal-production-release.lock",
    'test -f "$lock/owner"',
    `test "$(cat "$lock/owner")" = "${lockToken}"`,
    `test ! -e "/var/www/.polezno-stage-${expectedSha}"`,
    `test ! -e "/var/www/polezno-shared/releases/${expectedSha}.json"`,
    ...preflightChecks,
    'runtime="/var/www/polezno-shared/runtime/node-v22.23.5"',
    remoteRuntimeFingerprintFunction(),
    'runtime_exists=0; test ! -e "$runtime" || runtime_exists=1',
    'runtime_is_symlink=0; test ! -L "$runtime" || runtime_is_symlink=1',
    'runtime_is_directory=0; test ! -d "$runtime" || runtime_is_directory=1',
    'runtime_has_executable=0; runtime_version=""; runtime_fingerprint=""',
    'if test "$runtime_exists" = 1 && test "$runtime_is_symlink" = 0 && test "$runtime_is_directory" = 1 && test -x "$runtime/bin/node"; then',
    '  runtime_has_executable=1',
    '  runtime_version="$("$runtime/bin/node" --version 2>/dev/null || true)"',
    '  runtime_fingerprint="$(fingerprint_runtime "$runtime" 2>/dev/null || true)"',
    "fi",
    'printf "RUNTIME_EXISTS=%s\\nRUNTIME_IS_SYMLINK=%s\\nRUNTIME_IS_DIRECTORY=%s\\nRUNTIME_HAS_EXECUTABLE=%s\\nRUNTIME_VERSION=%s\\nRUNTIME_FINGERPRINT=%s\\n" "$runtime_exists" "$runtime_is_symlink" "$runtime_is_directory" "$runtime_has_executable" "$runtime_version" "$runtime_fingerprint"',
    `printf "NODE_INSTALL_TEMP_EXISTS=%s\\n" "$(test ! -e "/var/www/polezno-shared/runtime/.node-${expectedSha}" && test ! -L "/var/www/polezno-shared/runtime/.node-${expectedSha}" && echo 0 || echo 1)"`,
    `printf "NODE_PREVIOUS_EXISTS=%s\\n" "$(test ! -e "/var/www/polezno-shared/runtime/node-v22.23.5.previous-${expectedSha}" && test ! -L "/var/www/polezno-shared/runtime/node-v22.23.5.previous-${expectedSha}" && echo 0 || echo 1)"`,
    'report_file() { name="$1"; file="$2"; if test -L "$file"; then printf "%s_EXISTS=invalid\\n" "$name"; elif test -e "$file"; then if test -f "$file"; then printf "%s_EXISTS=1\\n" "$name"; printf "%s_BYTES=%s\\n" "$name" "$(stat -c "%s" "$file")"; printf "%s_SHA256=%s\\n" "$name" "$(sha256sum "$file" | awk \'{print $1}\')"; else printf "%s_EXISTS=invalid\\n" "$name"; fi; else printf "%s_EXISTS=0\\n" "$name"; fi; }',
    ...fileEntries.map(({ label, finalPath, partialPath }) => `report_file ${label}_FINAL "${finalPath}"\nreport_file ${label}_PARTIAL "${partialPath}"`),
    'free="$(df -B1 --output=avail /var/www | tail -n 1 | tr -d " ")"',
    'printf "FREE_BYTES=%s\\n" "$free"',
  ];
  return lines.join("\n");
}

function parseRemoteStageProbe(output, includeOwnerMedia, expectedRuntime) {
  const values = Object.fromEntries(String(output).split(/\r?\n/u).filter(Boolean).map((line) => {
    const separator = line.indexOf("=");
    return [line.slice(0, separator), line.slice(separator + 1)];
  }));
  const freeBytes = Number(values.FREE_BYTES);
  const runtimeFlags = [
    values.RUNTIME_EXISTS,
    values.RUNTIME_IS_SYMLINK,
    values.RUNTIME_IS_DIRECTORY,
    values.RUNTIME_HAS_EXECUTABLE,
    values.NODE_INSTALL_TEMP_EXISTS,
    values.NODE_PREVIOUS_EXISTS,
  ];
  if (!Number.isSafeInteger(freeBytes) || freeBytes < 0 || runtimeFlags.some((flag) => !["0", "1"].includes(flag))) {
    throw new Error("Remote staging preflight did not return valid storage and runtime state.");
  }
  const runtimeAction = canReuseNodeRuntime({
    runtimeExists: values.RUNTIME_EXISTS === "1",
    runtimeIsSymlink: values.RUNTIME_IS_SYMLINK === "1",
    runtimeIsDirectory: values.RUNTIME_IS_DIRECTORY === "1",
    runtimeHasExecutable: values.RUNTIME_HAS_EXECUTABLE === "1",
    installedVersion: values.RUNTIME_VERSION,
    expectedVersion: expectedRuntime.version,
    installedFingerprint: values.RUNTIME_FINGERPRINT,
    expectedFingerprint: expectedRuntime.fingerprint,
  }) ? "reuse" : "install";
  if (runtimeAction === "install" && [values.NODE_INSTALL_TEMP_EXISTS, values.NODE_PREVIOUS_EXISTS].some((value) => value !== "0")) {
    throw new Error("Remote Node runtime install paths already exist; preserving them and refusing overwrite.");
  }
  const file = (label) => {
    const exists = values[`${label}_EXISTS`];
    if (exists === "0") return { exists: false };
    if (exists !== "1") throw new Error(`Remote staging preflight found a non-regular ${label.toLowerCase()} transfer path; preserving it.`);
    const bytes = Number(values[`${label}_BYTES`]);
    const sha256 = values[`${label}_SHA256`];
    if (!Number.isSafeInteger(bytes) || bytes < 0 || !HASH_PATTERN.test(sha256 || "")) throw new Error(`Remote staging preflight could not verify ${label.toLowerCase()} size and checksum.`);
    return { exists: true, bytes, sha256 };
  };
  return {
    freeBytes,
    runtimeAction,
    bundleFinal: file("BUNDLE_FINAL"), bundlePartial: file("BUNDLE_PARTIAL"),
    runtimeFinal: file("RUNTIME_FINAL"), runtimePartial: file("RUNTIME_PARTIAL"),
    ownerMediaFinal: includeOwnerMedia ? file("OWNER_MEDIA_FINAL") : null,
    ownerMediaPartial: includeOwnerMedia ? file("OWNER_MEDIA_PARTIAL") : null,
    manifestFinal: file("MANIFEST_FINAL"), manifestPartial: file("MANIFEST_PARTIAL"),
  };
}

function planStageArchive(localPath, finalStatus, partialStatus, localSha256) {
  const localBytes = statSync(localPath).size;
  const localPrefixSha256 = partialStatus.exists ? sha256FilePrefix(localPath, partialStatus.bytes) : null;
  return planReleaseArchiveTransfer({ localBytes, localSha256, remoteFinal: finalStatus, remotePartial: partialStatus, localPrefixSha256 });
}

function remainingTransferBytes(plan, fileBytes) {
  return plan.action === "reuse" ? 0 : fileBytes - plan.offset;
}

async function transferVerifiedArchive(localPath, finalPath, partialPath, plan, expectedSha256, { releaseId, targetSha, label }) {
  const localBytes = statSync(localPath).size;
  if (plan.action !== "reuse") {
    const stream = await streamToRemoteFile(localPath, partialPath, { offset: plan.offset, releaseId, targetSha, label });
    console.log(JSON.stringify({ event: "transfer-complete", releaseId, targetSha, file: label, action: plan.action, ...stream }));
  } else {
    console.log(JSON.stringify({ event: "transfer-reused", releaseId, targetSha, file: label, bytes: localBytes, sha256: expectedSha256 }));
  }
  const sourcePath = plan.action === "reuse" && plan.target === "final" ? finalPath : partialPath;
  const failurePrefix = `TRANSFER_VERIFY_FAILED_${label.toUpperCase()}`;
  const lines = [
    "set -euo pipefail",
    `test -f "${sourcePath}" || { echo '${failurePrefix}_MISSING' >&2; exit 42; }`,
    `test "$(stat -c '%s' "${sourcePath}")" = "${localBytes}" || { echo '${failurePrefix}_SIZE' >&2; exit 43; }`,
    `test "$(sha256sum "${sourcePath}" | awk '{print $1}')" = "${expectedSha256}" || { echo '${failurePrefix}_CHECKSUM' >&2; exit 44; }`,
    ...(sourcePath === finalPath ? [] : [`test ! -e "${finalPath}" || { echo '${failurePrefix}_FINAL_PATH_EXISTS' >&2; exit 45; }`, `mv -- "${sourcePath}" "${finalPath}"`]),
    `test -f "${finalPath}" || { echo '${failurePrefix}_FINALIZE' >&2; exit 46; }`,
  ];
  remoteScript(lines.join("\n"));
}

async function stageArtifact(expectedSha, backup, artifact, temporaryDirectory, ownerMediaPackage, lockHandle, releaseId) {
  const bundleRemote = `/var/www/.polezno-transfer-${expectedSha}.tar.gz`;
  const bundlePartial = `${bundleRemote}.part`;
  const runtimeRemote = `/var/www/.irkportal-node-runtime-${expectedSha}.tar.gz`;
  const runtimePartial = `${runtimeRemote}.part`;
  const ownerMediaRemote = `/var/www/.irkportal-owner-media-${expectedSha}.tar.gz`;
  const ownerMediaPartial = `${ownerMediaRemote}.part`;
  const ownerMediaDirectory = `/var/www/polezno-shared/.owner-media-${expectedSha}`;
  const manifestRemote = `/var/www/polezno-shared/releases/${expectedSha}.json`;
  const manifestPending = `/var/www/.irkportal-manifest-${expectedSha}.json`;
  const manifestPartial = `${manifestPending}.part`;
  const runtimeArchive = path.join(temporaryDirectory, "node-v22.23.5-runtime.tar.gz");
  const manifestTemp = path.join(temporaryDirectory, "release-manifest.json");
  writeFileSync(manifestTemp, `${JSON.stringify(artifact.manifest, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  if (!lockHandle?.remoteToken) throw new Error("Release staging requires the acquired production activation lock.");
  if (artifact.manifest.nodeVersion !== REQUIRED_NODE || !HASH_PATTERN.test(artifact.manifest.runtimeFingerprint || "")) {
    throw new Error("Verified artifact does not carry the pinned Node runtime identity required for staging.");
  }
  if (statSync(artifact.bundlePath).size !== artifact.manifest.artifactBytes || sha256Sync(artifact.bundlePath) !== artifact.manifest.artifactSha256) {
    throw new Error("Application archive size or checksum no longer matches the verified artifact manifest.");
  }
  if (directoryFingerprint(RUNTIME_SOURCE_ROOT) !== artifact.manifest.runtimeFingerprint) {
    throw new Error("Local pinned Node runtime differs from the verified artifact runtime fingerprint.");
  }

  const fileEntries = [
    { label: "BUNDLE", finalPath: bundleRemote, partialPath: bundlePartial },
    { label: "RUNTIME", finalPath: runtimeRemote, partialPath: runtimePartial },
    { label: "MANIFEST", finalPath: manifestPending, partialPath: manifestPartial },
    ...(ownerMediaPackage ? [{ label: "OWNER_MEDIA", finalPath: ownerMediaRemote, partialPath: ownerMediaPartial }] : []),
  ];
  const preflightChecks = ownerMediaPackage ? [`test ! -e "${ownerMediaDirectory}"`] : [];
  const probe = parseRemoteStageProbe(remoteScript(remoteStageProbeScript({
    expectedSha,
    lockToken: lockHandle.remoteToken,
    fileEntries,
    preflightChecks,
  })).stdout, Boolean(ownerMediaPackage), {
    version: artifact.manifest.nodeVersion,
    fingerprint: artifact.manifest.runtimeFingerprint,
  });

  let runtimeHash = null;
  let runtimeArchiveBytes = 0;
  if (probe.runtimeAction === "install") {
    run("tar", ["-czf", runtimeArchive, "-C", "/opt", "node-22.23.5"]);
    if (directoryFingerprint(RUNTIME_SOURCE_ROOT) !== artifact.manifest.runtimeFingerprint) {
      throw new Error("Node runtime changed while its transfer archive was being prepared.");
    }
    runtimeHash = sha256Sync(runtimeArchive);
    runtimeArchiveBytes = statSync(runtimeArchive).size;
  }

  const bundleHash = artifact.manifest.artifactSha256;
  const manifestHash = sha256Sync(manifestTemp);
  const bundlePlan = planStageArchive(artifact.bundlePath, probe.bundleFinal, probe.bundlePartial, bundleHash);
  const manifestPlan = planStageArchive(manifestTemp, probe.manifestFinal, probe.manifestPartial, manifestHash);
  const runtimePlan = probe.runtimeAction === "install"
    ? planStageArchive(runtimeArchive, probe.runtimeFinal, probe.runtimePartial, runtimeHash)
    : null;
  const ownerMediaPlan = ownerMediaPackage
    ? planStageArchive(ownerMediaPackage.bundlePath, probe.ownerMediaFinal, probe.ownerMediaPartial, ownerMediaPackage.sha256)
    : null;
  const ownerMediaExpandedBytes = ownerMediaPackage ? directoryBytes(ownerMediaPackage.directory) : 0;
  const transferBytes =
    remainingTransferBytes(bundlePlan, statSync(artifact.bundlePath).size) +
    remainingTransferBytes(manifestPlan, statSync(manifestTemp).size) +
    (runtimePlan ? remainingTransferBytes(runtimePlan, runtimeArchiveBytes) : 0) +
    (ownerMediaPlan ? remainingTransferBytes(ownerMediaPlan, statSync(ownerMediaPackage.bundlePath).size) : 0);
  const includeRuntime = probe.runtimeAction === "install";
  const requiredBeforeTransfer = calculateMinimumStageFreeBytes({
    artifactExpandedBytes: artifact.manifest.artifactExpandedBytes,
    runtimeBytes: artifact.manifest.runtimeBytes,
    ownerMediaExpandedBytes,
    transferBytes,
    includeRuntime,
  });
  try { validateReleaseTransferSpace({ freeBytes: probe.freeBytes, requiredBytes: requiredBeforeTransfer }); }
  catch (error) {
    throw new Error(`Remote storage preflight failed before transfer: /var/www ${error instanceof Error ? error.message : "capacity check failed"}`);
  }
  const minimumBeforeUnpack = calculateMinimumStageFreeBytes({
    artifactExpandedBytes: artifact.manifest.artifactExpandedBytes,
    runtimeBytes: artifact.manifest.runtimeBytes,
    ownerMediaExpandedBytes,
    includeRuntime,
  });
  console.log(JSON.stringify({
    event: "stage-preflight-pass",
    releaseId,
    targetSha: expectedSha,
    runtime: probe.runtimeAction,
    transferBytes,
    freeBytes: probe.freeBytes,
    requiredFreeBytes: requiredBeforeTransfer,
    reusable: [bundlePlan, manifestPlan, runtimePlan, ownerMediaPlan].filter((plan) => plan?.action === "reuse").length,
    resumed: [bundlePlan, manifestPlan, runtimePlan, ownerMediaPlan].filter((plan) => plan?.action === "resume").length,
  }));

  await transferVerifiedArchive(artifact.bundlePath, bundleRemote, bundlePartial, bundlePlan, bundleHash, { releaseId, targetSha: expectedSha, label: "application" });
  if (runtimePlan) await transferVerifiedArchive(runtimeArchive, runtimeRemote, runtimePartial, runtimePlan, runtimeHash, { releaseId, targetSha: expectedSha, label: "node-runtime" });
  if (ownerMediaPackage) await transferVerifiedArchive(ownerMediaPackage.bundlePath, ownerMediaRemote, ownerMediaPartial, ownerMediaPlan, ownerMediaPackage.sha256, { releaseId, targetSha: expectedSha, label: "owner-media" });
  await transferVerifiedArchive(manifestTemp, manifestPending, manifestPartial, manifestPlan, manifestHash, { releaseId, targetSha: expectedSha, label: "manifest" });

  const runtimePath = "/var/www/polezno-shared/runtime/node-v22.23.5";
  const runtimeScript = includeRuntime
    ? [
      `runtime_tmp="/var/www/polezno-shared/runtime/.node-${expectedSha}"`,
      `runtime_previous="/var/www/polezno-shared/runtime/node-v22.23.5.previous-${expectedSha}"`,
      'test ! -e "$runtime_tmp" || { echo RUNTIME_STAGE_TEMP_EXISTS >&2; exit 51; }',
      'test ! -e "$runtime_previous" || { echo RUNTIME_PREVIOUS_PATH_EXISTS >&2; exit 52; }',
      `test "$(stat -c '%s' "${runtimeRemote}")" = "${runtimeArchiveBytes}" || { echo RUNTIME_ARCHIVE_SIZE_MISMATCH >&2; exit 53; }`,
      `test "$(sha256sum "${runtimeRemote}" | awk '{print $1}')" = "${runtimeHash}" || { echo RUNTIME_ARCHIVE_CHECKSUM_MISMATCH >&2; exit 54; }`,
      'mkdir -m 755 "$runtime_tmp"',
      `tar -xzf "${runtimeRemote}" -C "$runtime_tmp" --strip-components=1 || { echo RUNTIME_ARCHIVE_EXTRACTION_FAILED >&2; exit 55; }`,
      `test "$("$runtime_tmp/bin/node" --version)" = "${REQUIRED_NODE}" || { echo RUNTIME_VERSION_MISMATCH >&2; exit 56; }`,
      `test "$(fingerprint_runtime "$runtime_tmp")" = "${artifact.manifest.runtimeFingerprint}" || { echo RUNTIME_FINGERPRINT_MISMATCH >&2; exit 57; }`,
      'chown -R root:root "$runtime_tmp"',
      'find "$runtime_tmp" -type d -exec chmod 755 {} +',
      'if test -e "$runtime" || test -L "$runtime"; then mv -- "$runtime" "$runtime_previous" || { echo RUNTIME_BACKUP_FAILED >&2; exit 58; }; fi',
      'mv -- "$runtime_tmp" "$runtime" || { echo RUNTIME_ACTIVATION_FAILED >&2; exit 59; }',
    ].join("\n")
    : [
      `test "$("${runtimePath}/bin/node" --version)" = "${REQUIRED_NODE}" || { echo RUNTIME_VERSION_MISMATCH >&2; exit 56; }`,
      `test "$(fingerprint_runtime "${runtimePath}")" = "${artifact.manifest.runtimeFingerprint}" || { echo RUNTIME_FINGERPRINT_MISMATCH >&2; exit 57; }`,
    ].join("\n");
  const ownerMediaStage = ownerMediaPackage ? [
    `test "$(stat -c '%s' "${ownerMediaRemote}")" = "${statSync(ownerMediaPackage.bundlePath).size}" || { echo OWNER_MEDIA_ARCHIVE_SIZE_MISMATCH >&2; exit 61; }`,
    `test "$(sha256sum "${ownerMediaRemote}" | awk '{print $1}')" = "${ownerMediaPackage.sha256}" || { echo OWNER_MEDIA_ARCHIVE_CHECKSUM_MISMATCH >&2; exit 62; }`,
    `mkdir -m 700 "${ownerMediaDirectory}"`,
    `tar -xzf "${ownerMediaRemote}" -C "${ownerMediaDirectory}" || { echo OWNER_MEDIA_ARCHIVE_EXTRACTION_FAILED >&2; exit 63; }`,
    `chown -R deploy:deploy "${ownerMediaDirectory}"`,
    `chmod -R u+rwX,go-rwx "${ownerMediaDirectory}"`,
    `test "$(cat "${ownerMediaDirectory}/release-sha.txt")" = "${expectedSha}" || { echo OWNER_MEDIA_RELEASE_SHA_MISMATCH >&2; exit 64; }`,
    `test "$(find "${ownerMediaDirectory}" -maxdepth 1 -type f -name '*.webp' | wc -l)" -eq "${ownerMediaPackage.count}" || { echo OWNER_MEDIA_COUNT_MISMATCH >&2; exit 65; }`,
  ].join("\n") : "";
  const verifiedArchives = [bundleRemote, ...(runtimePlan ? [runtimeRemote] : []), ...(ownerMediaPackage ? [ownerMediaRemote] : [])].map((item) => `"${item}"`).join(" ");
  const scriptLines = [
    "set -euo pipefail",
    `test "$(hostname)" = "${HOSTNAME}"`,
    "lock=/var/lock/irkportal-production-release.lock",
    'test -f "$lock/owner" || { echo RELEASE_LOCK_MISSING >&2; exit 70; }',
    `test "$(cat "$lock/owner")" = "${lockHandle.remoteToken}" || { echo RELEASE_LOCK_TOKEN_MISMATCH >&2; exit 71; }`,
    `stage="/var/www/.polezno-stage-${expectedSha}"`,
    'test ! -e "$stage" || { echo CANDIDATE_STAGE_ALREADY_EXISTS >&2; exit 72; }',
    'runtime="/var/www/polezno-shared/runtime/node-v22.23.5"',
    "mkdir -p /var/www/polezno-shared/runtime /var/www/polezno-shared/releases",
    remoteRuntimeFingerprintFunction(),
    `free="$(df -B1 --output=avail /var/www | tail -n 1 | tr -d ' ')"`,
    `required="${minimumBeforeUnpack}"`,
    'if test "$free" -lt "$required"; then printf "STAGE_STORAGE_REQUIRED=%s FREE_BYTES=%s\\n" "$required" "$free" >&2; exit 31; fi',
    runtimeScript,
    `test "$(stat -c '%s' "${bundleRemote}")" = "${artifact.manifest.artifactBytes}" || { echo APPLICATION_ARCHIVE_SIZE_MISMATCH >&2; exit 73; }`,
    `test "$(sha256sum "${bundleRemote}" | awk '{print $1}')" = "${bundleHash}" || { echo APPLICATION_ARCHIVE_CHECKSUM_MISMATCH >&2; exit 74; }`,
    `mkdir -m 755 "$stage" || { echo CANDIDATE_STAGE_CREATE_FAILED >&2; exit 75; }`,
    `tar -xzf "${bundleRemote}" -C "$stage" || { echo APPLICATION_ARCHIVE_EXTRACTION_FAILED >&2; exit 76; }`,
    ownerMediaStage,
    `printf '%s\\n' '${expectedSha}' > "$stage/.phase-a-source-sha"`,
    `chown -R deploy:deploy "$stage"`,
    `ln -s /var/www/polezno-shared/env/production.env "$stage/.env.production"`,
    `mkdir -p "$stage/public"`,
    `test ! -e "$stage/public/media" || { echo STAGED_MEDIA_PATH_CONFLICT >&2; exit 77; }`,
    `ln -s /var/www/polezno-shared/media "$stage/public/media"`,
    `test -r "$stage/.env.production" && test -d "$stage/public/media" || { echo STAGED_RUNTIME_LINKS_INVALID >&2; exit 78; }`,
    `test "$("$runtime/bin/node" --version)" = "${REQUIRED_NODE}" || { echo STAGED_NODE_VERSION_MISMATCH >&2; exit 79; }`,
    `test "$(fingerprint_runtime "$runtime")" = "${artifact.manifest.runtimeFingerprint}" || { echo STAGED_NODE_FINGERPRINT_MISMATCH >&2; exit 80; }`,
    `test "$(cat "$stage/.phase-a-source-sha")" = "${expectedSha}" || { echo STAGED_SOURCE_SHA_MISMATCH >&2; exit 81; }`,
    `test "$("/usr/bin/node" -e 'const x=require(process.argv[1]); if(x.commitSha!==process.argv[2]) process.exit(1); process.stdout.write(x.commitSha)' "$stage/.next/release-identity.json" '${expectedSha}')" = "${expectedSha}" || { echo STAGED_BUILD_IDENTITY_MISMATCH >&2; exit 82; }`,
    `test ! -e "${manifestRemote}" || { echo RELEASE_MANIFEST_ALREADY_EXISTS >&2; exit 83; }`,
    `mv -- "${manifestPending}" "${manifestRemote}" || { echo RELEASE_MANIFEST_ACTIVATION_FAILED >&2; exit 84; }`,
    `rm -f -- ${verifiedArchives}`,
    `printf 'STAGED_SHA=%s\\n' '${expectedSha}'`,
    `printf 'STAGE_PATH=%s\\n' "$stage"`,
    `printf 'NODE_VERSION=%s\\n' "$("$runtime/bin/node" --version)"`,
  ];
  const output = remoteScript(scriptLines.join("\n")).stdout;
  if (!output.includes(`STAGED_SHA=${expectedSha}`) || !output.includes(`NODE_VERSION=${REQUIRED_NODE}`)) throw new Error("Artifact stage acceptance failed: staged SHA or pinned Node version was not confirmed.");
  return { status: "staged", stagePath: `/var/www/.polezno-stage-${expectedSha}`, ownerMediaDirectory: ownerMediaPackage ? ownerMediaDirectory : null, backupId: backup.backupId, transferBytes, runtimeAction: probe.runtimeAction };
}

function activateArtifact(expectedSha, backupId) {
  const command = `/usr/bin/node /var/www/.polezno-stage-${expectedSha}/scripts/deploy-single-directory.mjs --activate --execute --expected-sha ${expectedSha} --expected-hostname ${HOSTNAME} --backup-id ${backupId}`;
  const output = ssh(command).stdout;
  if (!output.includes(`"sha": "${expectedSha}"`) && !output.includes(`"sha":"${expectedSha}"`)) throw new Error("Single-directory activation did not confirm the candidate SHA.");
  return { status: "activated", sha: expectedSha };
}

function parseOwnerMediaReport(output) {
  const marker = "OWNER_MEDIA_IMPORT_RESULT=";
  const resultLine = output.split(/\r?\n/).reverse().find((line) => line.startsWith(marker));
  if (!resultLine) throw new Error("Owner photo CMS import did not return a structured result.");
  return JSON.parse(resultLine.slice(marker.length));
}

function parseOwnerMigrationReport(output) {
  const marker = "{\"status\":\"CMS_OWNER_MIGRATION_";
  const resultLine = output.split(/\r?\n/u).reverse().find((line) => line.startsWith(marker));
  if (!resultLine) throw new Error("Owner-experience migration did not return a structured result.");
  return JSON.parse(resultLine);
}

function runOwnerExperienceMigration(databaseUrl, buildRoot, { apply = false } = {}) {
  const expectedDatabase = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//u, ""));
  const output = run(process.execPath, [
    "scripts/migrate-owner-experience.bundle.mjs",
    "--rehearsal",
    "--expected-database",
    expectedDatabase,
    ...(apply ? ["--apply"] : []),
  ], {
    cwd: buildRoot,
    env: {
      PATH: nodeRuntimePath(process.execPath, process.env.PATH || "/usr/bin:/bin"),
      HOME: process.env.HOME,
      LANG: process.env.LANG || "C.UTF-8",
      DATABASE_URL: databaseUrl,
      NODE_ENV: "production",
      NPM_CONFIG_USERCONFIG: "/dev/null",
      NPM_CONFIG_CACHE: process.env.NPM_CONFIG_CACHE || path.join(os.homedir(), ".npm"),
      CI: "1",
    },
  });
  return parseOwnerMigrationReport(output.stdout);
}

const OWNER_MIGRATION_COUNT = EXPECTED_RELEASE_MIGRATIONS.length;

function rehearseOwnerExperienceMigration(databaseUrl, buildRoot) {
  const before = runOwnerExperienceMigration(databaseUrl, buildRoot);
  if (!hasMigrationActions(before, { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["apply", "already-applied"], expectedCount: OWNER_MIGRATION_COUNT, expectedNames: EXPECTED_RELEASE_MIGRATIONS })) {
    throw new Error("Owner-experience migration rehearsal found an inconsistent schema state.");
  }
  if (!migrationNeedsApply(before)) {
    return { before, applied: { migrations: [] }, after: before, status: "already-applied" };
  }
  const applied = runOwnerExperienceMigration(databaseUrl, buildRoot, { apply: true });
  if (!hasMigrationActions(applied, { status: "CMS_OWNER_MIGRATION_APPLY_PASS", actions: ["applied", "already-applied"], expectedCount: OWNER_MIGRATION_COUNT, expectedNames: EXPECTED_RELEASE_MIGRATIONS })) {
    throw new Error("Owner-experience migration rehearsal did not apply or verify every migration.");
  }
  const after = runOwnerExperienceMigration(databaseUrl, buildRoot);
  if (!hasMigrationActions(after, { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["already-applied"], expectedCount: OWNER_MIGRATION_COUNT, expectedNames: EXPECTED_RELEASE_MIGRATIONS })) {
    throw new Error("Owner-experience migration rehearsal did not pass its idempotent second dry-run.");
  }
  return { before, applied, after };
}

function runProductionOwnerExperienceMigration(expectedSha, backupId) {
  if (!isValidBackupId(backupId)) throw new Error("Production migration requires a validated UTC backup identity.");
  const stageDirectory = `/var/www/.polezno-stage-${expectedSha}`;
  const runtime = "/var/www/polezno-shared/runtime/node-v22.23.5/bin/node";
  const migrationScript = `${stageDirectory}/scripts/migrate-owner-experience.bundle.mjs`;
  const commonArgs = `--allow-production --expected-database polezno_production --expected-hostname ${HOSTNAME} --expected-sha ${expectedSha} --backup-id ${backupId}`;
  const command = `set -euo pipefail\ntest "$(hostname)" = "${HOSTNAME}"\ntest -r "${stageDirectory}/.env.production"\ntest -r "${migrationScript}"\ncd "${stageDirectory}"\nrun_migration() { NODE_ENV=production PAYLOAD_ROOT="${stageDirectory}" "${runtime}" --env-file="${stageDirectory}/.env.production" "${migrationScript}" ${commonArgs} "$@"; }\nrun_migration`;
  const firstOutput = remoteScript(command).stdout;
  const firstReportLine = firstOutput.split(/\r?\n/u).find((line) => line.startsWith("{\"status\":\"CMS_OWNER_MIGRATION_"));
  const firstReport = firstReportLine ? JSON.parse(firstReportLine) : null;
  if (!hasMigrationActions(firstReport, { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["apply", "already-applied"], expectedCount: OWNER_MIGRATION_COUNT, expectedNames: EXPECTED_RELEASE_MIGRATIONS })) {
    throw new Error("Guarded production owner-experience migration dry-run returned an inconsistent result.");
  }
  if (!migrationNeedsApply(firstReport)) {
    return { status: "no-pending-migrations", migrations: [], report: firstReport };
  }
  const appliedOutput = remoteScript(`${command.replace(/\nrun_migration$/u, "\nrun_migration --apply\nrun_migration")}`).stdout;
  const reports = appliedOutput.split(/\r?\n/u)
    .filter((line) => line.startsWith("{\"status\":\"CMS_OWNER_MIGRATION_"))
    .map((line) => JSON.parse(line));
  if (reports.length !== 2 ||
      !hasMigrationActions(reports[0], { status: "CMS_OWNER_MIGRATION_APPLY_PASS", actions: ["applied", "already-applied"], expectedCount: OWNER_MIGRATION_COUNT, expectedNames: EXPECTED_RELEASE_MIGRATIONS }) ||
      !hasMigrationActions(reports[1], { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["already-applied"], expectedCount: OWNER_MIGRATION_COUNT, expectedNames: EXPECTED_RELEASE_MIGRATIONS })) {
    throw new Error("Guarded production owner-experience migration did not pass apply/idempotency checks.");
  }
  return { status: "production-migration-pass", migrations: reports[0].appliedLedgerEntries };
}

function cleanupInactiveStagedArtifact(expectedSha, previousSha) {
  if (!SHA_PATTERN.test(expectedSha) || !SHA_PATTERN.test(previousSha)) {
    throw new Error("Inactive stage cleanup requires validated release identities.");
  }
  const stageDirectory = "/var/www/.polezno-stage-" + expectedSha;
  const command = [
    "set -eu",
    'test "$(hostname)" = "' + HOSTNAME + '"',
    'test -d "' + stageDirectory + '"',
    'test ! -L "' + stageDirectory + '"',
    'test "$(cat "' + stageDirectory + '/.phase-a-source-sha")" = "' + expectedSha + '"',
    'test "$(cat /var/www/polezno/.phase-a-source-sha)" = "' + previousSha + '"',
    "if /usr/bin/pgrep -u deploy -f '[m]igrate-owner-experience.bundle.mjs' >/dev/null; then echo 'Migration process is still active; stage retained.' >&2; exit 1; fi",
    'rm -rf -- "' + stageDirectory + '"',
    'test ! -e "' + stageDirectory + '"',
    "printf 'INACTIVE_STAGE_CLEANED=" + expectedSha + "\\n'",
  ].join("\n");
  const output = remoteScript(command).stdout;
  if (!output.includes("INACTIVE_STAGE_CLEANED=" + expectedSha)) {
    throw new Error("Inactive release stage cleanup was not confirmed.");
  }
}

function importOwnerPhotos(expectedSha, backup, ownerMediaPackage) {
  const activePath = "/var/www/polezno";
  const mediaDirectory = `/var/www/polezno-shared/.owner-media-${expectedSha}`;
  const invoke = (apply) => {
    const command = `set -eu
test "$(hostname)" = "${HOSTNAME}"
test "$(cat "${activePath}/.phase-a-source-sha")" = "${expectedSha}"
runuser -u deploy -- env NODE_ENV=production PAYLOAD_ROOT="${activePath}" "${SHARED_NODE}" --env-file="${activePath}/.env.production" "${activePath}/scripts/owner-photo-import.bundle.mjs" --target production --expected-database ${PRODUCTION_DB} --release-sha ${expectedSha} --backup-id ${backup.backupId} --previous-sha ${releaseState.preflight.currentSha} --assets-dir "${mediaDirectory}" --selection "${mediaDirectory}/photo-selection.json"${apply ? " --apply" : ""}
`;
    return parseOwnerMediaReport(ssh(command).stdout);
  };
  const before = invoke(false);
  if (before.mode !== "dry-run" || before.target !== "production" || before.itemCount !== ownerMediaPackage.count) {
    throw new Error("Production photo dry-run did not match the reviewed 13-image package.");
  }
  const applied = invoke(true);
  if (applied.mode !== "apply" || applied.target !== "production" || applied.itemCount !== ownerMediaPackage.count) {
    throw new Error("Production photo import did not apply the complete reviewed package.");
  }
  const after = invoke(false);
  if (after.mode !== "dry-run" || after.created !== 0) {
    throw new Error("Production photo import did not pass its immediate idempotency check.");
  }
  return { status: "cms-import-pass", items: after.itemCount, createdAfterApply: after.created };
}

function cleanupOwnerMediaPackage(expectedSha, itemCount) {
  const directory = `/var/www/polezno-shared/.owner-media-${expectedSha}`;
  const output = remoteScript(`set -eu\ntest "$(hostname)" = "${HOSTNAME}"\ntest "$(cat "${directory}/release-sha.txt")" = "${expectedSha}"\ntest "$(find "${directory}" -maxdepth 1 -type f -name '*.webp' | wc -l)" -eq "${itemCount}"\nrm -rf -- "${directory}"\ntest ! -e "${directory}"\nprintf 'OWNER_MEDIA_PACKAGE_CLEANED=${expectedSha}\\n'\n`).stdout;
  if (!output.includes(`OWNER_MEDIA_PACKAGE_CLEANED=${expectedSha}`)) throw new Error("Owner media staging cleanup was not confirmed.");
}

async function postDeployAcceptance(expectedSha, ownerMediaPackage = null) {
  const after = readProductionPreflight(expectedSha);
  if (after.currentSha !== expectedSha) throw new Error("Production health does not report the candidate SHA.");
  const nodeCheck = remoteScript(`set -eu\nPID="$(runuser -u deploy -- pm2 pid polezno-production | tail -n 1)"\nEXEC="$(readlink "/proc/$PID/exe")"\nCWD="$(readlink "/proc/$PID/cwd")"\nPORTS="$(ss -ltnp 'sport = :3001')"\ntest "$CWD" = "/var/www/polezno"\ntest "$EXEC" = "${SHARED_NODE}"\nprintf 'PM2_PID=%s\\nRUNTIME=%s\\nCWD=%s\\n' "$PID" "$EXEC" "$CWD"\nprintf '%s' "$PORTS" | grep -q "pid=$PID,"\n`).stdout;
  const smokeEnv = { ...process.env, SITE_URL, EXPECTED_GIT_SHA: expectedSha };
  run("npm", ["run", "release:smoke"], { env: smokeEnv, stdio: "inherit" });
  const urls = ["/passport", "/explore/photos", "/about", "/explore/ulitsa-karla-marksa-istoriya", "/explore/derevyannyi-irkutsk-nalichniki", "/explore/mauritanskii-zamok-irkutsk-muzei", "/sitemap.xml", "/robots.txt", "/admin/login"];
  const results = [];
  for (const route of urls) {
    const response = await fetchReleaseProbe(`${SITE_URL}${route}`, { cache: "no-store", redirect: "follow" });
    if (response.status < 200 || response.status >= 400) throw new Error(`Production route ${route} returned HTTP ${response.status}.`);
    results.push({ route, status: response.status });
  }
  const sitemap = await (await fetchReleaseProbe(`${SITE_URL}/sitemap.xml`, { cache: "no-store" })).text();
  for (const route of ["/passport", "/explore/ulitsa-karla-marksa-istoriya", "/explore/derevyannyi-irkutsk-nalichniki", "/explore/mauritanskii-zamok-irkutsk-muzei"]) {
    if (!sitemap.includes(route)) throw new Error(`Sitemap is missing published route ${route}.`);
  }
  if (/draft|preview/i.test(sitemap)) throw new Error("Sitemap contains a draft or preview reference.");
  if (ownerMediaPackage) {
    const listResponse = await fetchReleaseProbe(`${SITE_URL}/explore/photos`, { cache: "no-store" });
    const photoIndex = await listResponse.text();
    const selection = JSON.parse(readFileSync(path.join(ownerMediaPackage.directory, "photo-selection.json"), "utf8"));
    if (!listResponse.ok || !hasReviewedOwnerPhotoCredits(photoIndex, selection.sources)) {
      throw new Error("Published owner photo index is missing the reviewed photographer credits.");
    }
    for (const photo of selection.assets) {
      const response = await fetchReleaseProbe(`${SITE_URL}/explore/photos/${encodeURIComponent(photo.id)}`, { cache: "no-store" });
      const page = await response.text();
      const photographer = resolveOwnerPhotoPhotographer(photo, selection.sources);
      if (!response.ok || !containsVisibleText(page, photographer) || !containsVisibleText(page, photo.title)) {
        throw new Error(`Published owner photo or attribution is unavailable: ${photo.id}.`);
      }
    }
    const home = await (await fetchReleaseProbe(SITE_URL, { cache: "no-store" })).text();
    if (!hasImageWithAlt(home, "Иркутский мост над Ангарой и панорама города")) {
      throw new Error("Published homepage is not rendering the selected owner-provided city hero.");
    }
  }
  const processes = readRemotePm2Snapshot();
  assertPm2Process(processes.production, { status: "online", interpreter: SHARED_NODE, cwd: "/var/www/polezno" });
  if (JSON.stringify(processes.staging) !== JSON.stringify(releaseState.preflight?.processes?.staging)) throw new Error("Staging PM2 runtime changed during the production release.");
  return { status: "accepted", sha: expectedSha, runtime: nodeCheck.trim(), pm2: processes.production, staging: processes.staging, routes: results };
}
function rollback(expectedSha, previousSha) {
  const liveHealth = JSON.parse(ssh("curl -fsS --max-time 8 http://127.0.0.1:3001/api/health").stdout);
  if (liveHealth.commitSha === previousSha && liveHealth.status === "ok" && liveHealth.database === "up" && liveHealth.app === "up") {
    console.log(`Rollback already complete: the previous SHA ${previousSha} is healthy.`);
    return;
  }
  if (liveHealth.commitSha !== expectedSha) throw new Error("Rollback refused because production reports neither the candidate nor a healthy previous release.");
  const command = `/usr/bin/node /var/www/polezno/scripts/rollback-single-directory-production.mjs --expected-hostname ${HOSTNAME} --expected-current-sha ${expectedSha} --previous-sha ${previousSha} --execute`;
  const output = ssh(command).stdout;
  if (!output.includes('"status": "rollback-pass"') && !output.includes('"status":"rollback-pass"')) throw new Error("The canonical rollback runner did not confirm recovery.");
}

function cleanRehearsal(snapshot, workDirectory) {
  if (snapshot?.database && snapshot?.role) {
    try { run("sudo", ["-n", "-u", "postgres", "dropdb", "--if-exists", "--force", snapshot.database]); } catch (error) { console.error(`Disposable database cleanup not confirmed for ${snapshot.database}: ${error.message}`); }
    try { pg(`DROP ROLE IF EXISTS ${snapshot.role};\n`); } catch (error) { console.error(`Disposable role cleanup not confirmed for ${snapshot.role}: ${error.message}`); }
  }
  if (workDirectory && workDirectory.startsWith("/tmp/irkportal-release-")) {
    rmSync(workDirectory, { recursive: true, force: true });
  }
}

function printHelp() {
  console.log(`IrkPortal external release pipeline\n\n  npm run release:production -- --sha <full-sha>\n  npm run release:production -- --sha <full-sha> --execute\n  npm run release:production -- --sha <full-sha> --build-only --execute\n  npm run release:production -- --sha <full-sha> --deploy-artifact --execute\n  npm run release:production -- --sha <full-sha> --qa-artifact --execute\n  npm run release:production -- --hotfix media-static --sha <full-sha> --expected-current-sha <live-sha> --build-only\n  npm run release:production -- --hotfix media-static --sha <full-sha> --expected-current-sha <live-sha> --build-only --execute\n  npm run release:production -- --hotfix media-static --sha <full-sha> --expected-current-sha <live-sha> --deploy-artifact --execute\n\nHotfix profiles: media-metadata, media-static, crm-review (exact reviewed diffs only).\nDry-run is the default. Media import is opt-in via --import-owner-media. QA is isolated and can be rerun against a verified artifact with --qa-artifact. Requires Linux/WSL Node ${REQUIRED_NODE}, the existing SSH key path in IRKPORTAL_SSH_KEY, and strict host-key verification. No build runs on the production VPS.`);
}

let releaseState = { currentSha: null, preflight: null };
let globalLocalLock = null;
const cli = parseArgs(process.argv.slice(2));
if (cli.help) printHelp();
else try {
  const hotfixProfile = assertHotfixOptions(cli);
  requireLinuxRuntime();
  if (!cli.sha || !SHA_PATTERN.test(cli.sha)) throw new Error("Pass --sha with the exact full candidate SHA.");
  if (cli.expectedCurrentSha && !SHA_PATTERN.test(cli.expectedCurrentSha)) throw new Error("--expected-current-sha must be a full SHA.");
  const source = assertCleanExactSource(cli.sha);
  const hotfixPolicy = hotfixProfile ? assertHotfixSource({ profile: hotfixProfile, expectedCurrentSha: cli.expectedCurrentSha, targetSha: cli.sha, sourceBranch: source.branch, git: args => git(args, { showStderr: false }).stdout }) : null;
  const artifactDirectory = process.env.IRKPORTAL_ARTIFACT_DIR || path.join("/mnt/d", "AI_WORKSPACE", "Artifacts", "irkportal-releases");
  const releaseId = randomBytes(12).toString("hex");

  if (cli.qaArtifact) {
    const reusableArtifact = readVerifiedArtifact(cli.sha, artifactDirectory);
    assertHotfixArtifactPolicy(reusableArtifact.manifest, hotfixPolicy);
    if (!cli.execute) {
      console.log(JSON.stringify({ event: "artifact-qa-plan", releaseId, targetSha: cli.sha, artifactSha256: reusableArtifact.manifest.artifactSha256, noBuild: true, noProductionMutation: true }));
      process.exit(0);
    }
    assertBuildStorage(artifactDirectory);
    assertLocalBuildPrerequisites();
    await assertOwnerBrowserAcceptanceReady(artifactDirectory, true);
    if (cli.importOwnerMedia) {
      shouldIncludeOwnerMediaImport({ requested: true, manifestHasOwnerMedia: Boolean(reusableArtifact.manifest.ownerMedia) });
    }
    console.log(JSON.stringify({ event: "artifact-qa-start", releaseId, targetSha: cli.sha, artifactSha256: reusableArtifact.manifest.artifactSha256, rebuild: false }));
    await rerunArtifactBrowserAcceptance(cli.sha, artifactDirectory, reusableArtifact);
    process.exit(0);
  }

  if (!cli.deployArtifact) {
    assertBuildStorage(artifactDirectory);
    assertLocalBuildPrerequisites();
    await assertOwnerBrowserAcceptanceReady(artifactDirectory);
  }

  let temporaryDirectory = null;
  let snapshot = null;
  let snapshotBackup = null;
  let backup = null;
  let artifact = null;
  let buildRoot = null;
  let ownerMediaPackage = null;
  let localLock = null;
  let preflight = null;
  const localLockPath = path.join(os.tmpdir(), `irkportal-release-${cli.sha}.lock`);

  const steps = [];
  if (!cli.deployArtifact) {
    steps.push({ name: "preflight", run: async () => {
      preflight = readProductionPreflight(cli.sha);
      releaseState.currentSha = preflight.currentSha;
      releaseState.preflight = preflight;
      let pushReadiness;
      if (hotfixPolicy) {
        assertHotfixSourceStillExact(hotfixPolicy);
        pushReadiness = assertPushReadiness(cli.sha, source.branch, hotfixPolicy, preflight.currentSha);
        if (pushReadiness.status === "already-active") return { alreadyActive: true, currentSha: preflight.currentSha };
      } else {
        if (cli.expectedCurrentSha && preflight.currentSha !== cli.expectedCurrentSha) throw new Error("Production SHA changed from the explicit expected baseline.");
        if (isAlreadyActive(preflight.currentSha, cli.sha)) return { alreadyActive: true, currentSha: preflight.currentSha };
        pushReadiness = assertPushReadiness(cli.sha, source.branch);
      }
      console.log(JSON.stringify({ event: "release-preflight-pass", releaseId, mode: cli.execute ? "execute" : "plan", source, production: preflight, targetSha: cli.sha, branchTarget: PRODUCTION_BRANCH, pushReadiness, ...(hotfixPolicy ? { hotfix: hotfixPolicy } : {}) }));
      return { alreadyActive: false };
    } });
    steps.push({ name: "backup", run: async () => {
      if (hotfixPolicy) {
        assertHotfixSourceStillExact(hotfixPolicy);
        const ready = assertHotfixBaseline(hotfixPolicy, { liveSha: readHotfixLiveSha(), remoteSha: readHotfixRemoteSha() });
        if (ready.status === "already-active") throw new Error("Exact hotfix became active before snapshot; rerun the no-op preflight.");
      }
      snapshotBackup = remoteBackup(cli.sha);
      if (hotfixPolicy && snapshotBackup.metadata.previousProductionSha !== hotfixPolicy.baselineSha) throw new Error("Hotfix backup snapshot baseline changed; refusing build.");
      console.log(JSON.stringify({ event: "source-snapshot-backup-pass", releaseId, targetSha: cli.sha, backupId: snapshotBackup.backupId, previousSha: snapshotBackup.metadata.previousProductionSha }));
      return snapshotBackup;
    } });
    steps.push({ name: "restore", run: async () => {
      temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), `irkportal-release-${cli.sha}-`));
      const id = snapshotBackup.backupId;
      const remoteBase = `/var/backups/polezno`;
      const names = [`polezno_${id}.dump`, `polezno_${id}.dump.sha256`, `polezno_media_${id}.tar.gz`, `polezno_media_${id}.tar.gz.sha256`];
      await Promise.all(names.map((name) => streamRemoteFile(`${remoteBase}/${name}`, path.join(temporaryDirectory, name))));
      snapshot = restoreSnapshot(temporaryDirectory, id, (created) => { snapshot = created; });
      const restoredSnapshotFingerprint = await fingerprintRestoredSnapshot(snapshot.database);
      if (!snapshotsHaveCompatibleContent(snapshotBackup, restoredSnapshotFingerprint)) {
        throw new Error("Restored sanitized database content differs from the production source snapshot.");
      }
      console.log(`Production backup restored to disposable ${snapshot.database}; user and lead table data excluded.`);
      return { database: snapshot.database };
    } });
    steps.push({ name: "build", run: async () => {
      buildRoot = prepareBuildSource(cli.sha, temporaryDirectory);
      ownerMediaPackage = shouldIncludeOwnerMediaImport({ requested: cli.importOwnerMedia, manifestHasOwnerMedia: cli.importOwnerMedia })
        ? prepareOwnerMediaPackage(cli.sha, temporaryDirectory)
        : null;
      runBuild(
        snapshot.url,
        buildRoot,
        cli.sha,
        ownerMediaPackage,
        path.join(temporaryDirectory, `polezno_media_${snapshotBackup.backupId}.tar.gz`),
      );
      return { status: "build-pass" };
    } });
    steps.push({ name: "artifact", run: async () => {
      artifact = createArtifact(cli.sha, snapshotBackup, temporaryDirectory, path.join(temporaryDirectory, `polezno_media_${snapshotBackup.backupId}.tar.gz`), buildRoot, ownerMediaPackage, hotfixPolicy);
      mkdirSync(artifactDirectory, { recursive: true, mode: 0o700 });
      const bundleAction = persistVerifiedArtifactFile(artifact.bundlePath, path.join(artifactDirectory, path.basename(artifact.bundlePath)), artifact.manifest.artifactSha256);
      const manifestAction = persistVerifiedArtifactFile(artifact.manifestPath, path.join(artifactDirectory, path.basename(artifact.manifestPath)), sha256Sync(artifact.manifestPath));
      if (ownerMediaPackage) {
        persistVerifiedArtifactFile(ownerMediaPackage.bundlePath, path.join(artifactDirectory, path.basename(ownerMediaPackage.bundlePath)), ownerMediaPackage.sha256);
      }
      console.log(JSON.stringify({ event: "artifact-verified", releaseId, targetSha: cli.sha, artifactSha256: artifact.manifest.artifactSha256, artifactBytes: artifact.manifest.artifactBytes, bundleAction, manifestAction, ownerMediaIncluded: Boolean(ownerMediaPackage) }));
      return artifact.manifest;
    } });
    steps.push({ name: "qa", run: async () => {
      if (process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE !== "1") return { status: "not-requested" };
      try {
        const result = runOwnerBrowserAcceptance(snapshot.url, buildRoot, cli.sha, path.join(temporaryDirectory, `polezno_media_${snapshotBackup.backupId}.tar.gz`), ownerMediaPackage, artifactDirectory);
        recordArtifactQaResult(artifact, artifactDirectory, result);
        return result;
      } catch (error) {
        try { recordArtifactQaResult(artifact, artifactDirectory, { status: "failed" }); }
        catch (manifestError) {
          console.error(`QA failure was not recorded in the verified artifact manifest: ${manifestError instanceof Error ? manifestError.message : "manifest update failed"}`);
        }
        throw error;
      }
    } });
  } else {
    artifact = readVerifiedArtifact(cli.sha, artifactDirectory);
    assertHotfixArtifactPolicy(artifact.manifest, hotfixPolicy);
    preflight = readProductionPreflight(cli.sha);
    let pushReadiness;
    if (hotfixPolicy) {
      assertHotfixSourceStillExact(hotfixPolicy);
      pushReadiness = assertPushReadiness(cli.sha, source.branch, hotfixPolicy, preflight.currentSha);
      if (pushReadiness.status === "already-active") {
        console.log(JSON.stringify({ event: "hotfix-already-active", targetSha: cli.sha, hotfix: hotfixPolicy, noServerMutation: true }));
        process.exit(0);
      }
    } else if (cli.expectedCurrentSha && preflight.currentSha !== cli.expectedCurrentSha) {
      throw new Error("Production SHA changed from the explicit expected baseline.");
    }
    if (artifact.manifest.sourceSnapshot.productionSha !== preflight.currentSha) {
      throw new Error("The verified artifact backup snapshot no longer matches the current production SHA.");
    }
    releaseState.currentSha = preflight.currentSha;
    releaseState.preflight = preflight;
    if (!hotfixPolicy) pushReadiness = assertPushReadiness(cli.sha, source.branch);
    const includeOwnerMedia = shouldIncludeOwnerMediaImport({ requested: cli.importOwnerMedia, manifestHasOwnerMedia: Boolean(artifact.manifest.ownerMedia) });
    if (includeOwnerMedia) {
      const ownerMediaPath = path.join(artifactDirectory, `irkportal-owner-media-${cli.sha}.tar.gz`);
      if (!existsSync(ownerMediaPath) || sha256Sync(ownerMediaPath) !== artifact.manifest.ownerMedia.packageSha256) {
        throw new Error("The requested owner-media package is missing or does not match the verified artifact manifest.");
      }
      if (cli.execute) {
        temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), `irkportal-release-${cli.sha}-`));
        ownerMediaPackage = loadOwnerMediaPackage(cli.sha, artifactDirectory, temporaryDirectory, artifact.manifest.ownerMedia);
      }
    }
    const qaStatus = artifact.manifest.browserAcceptance?.status || "not-requested";
    if (["pending", "failed"].includes(qaStatus) && process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE !== "1") {
      throw new Error(`The verified artifact has browser QA status ${qaStatus}; rerun isolated QA with --qa-artifact before deployment.`);
    }
    if (process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE === "1" && qaStatus !== "pass") {
      assertBuildStorage(artifactDirectory);
      assertLocalBuildPrerequisites();
      await assertOwnerBrowserAcceptanceReady(artifactDirectory, true);
    }
    if (!cli.execute) {
      console.log(JSON.stringify({ event: "artifact-deploy-plan", releaseId, targetSha: cli.sha, artifactSha256: artifact.manifest.artifactSha256, production: preflight, pushReadiness, ownerMediaImport: includeOwnerMedia, qaStatus, noServerMutation: true, ...(hotfixPolicy ? { hotfix: hotfixPolicy } : {}) }));
      process.exit(0);
    }
    steps.push({ name: "preflight", run: async () => {
      const current = readProductionPreflight(cli.sha);
      if (!hotfixPolicy && current.currentSha !== preflight.currentSha) throw new Error("Production SHA changed while waiting to acquire the release lock.");
      preflight = current;
      releaseState.currentSha = current.currentSha;
      releaseState.preflight = current;
      let ready;
      if (hotfixPolicy) {
        assertHotfixSourceStillExact(hotfixPolicy);
        ready = assertPushReadiness(cli.sha, source.branch, hotfixPolicy, current.currentSha);
      } else ready = assertPushReadiness(cli.sha, source.branch);
      return { alreadyActive: isAlreadyActive(current.currentSha, cli.sha), pushReadiness: ready };
    } });
    steps.push({ name: "artifact", run: async () => ({ status: "reused-verified-artifact", sha256: artifact.manifest.artifactSha256, bytes: artifact.manifest.artifactBytes }) });
    steps.push({ name: "qa", run: async () => {
      if (process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE !== "1" || qaStatus === "pass") return { status: qaStatus };
      return rerunArtifactBrowserAcceptance(cli.sha, artifactDirectory, artifact);
    } });
  }

  if (cli.buildOnly) {
    if (cli.execute) {
      try {
        const result = await executeReleasePipeline({
          steps,
          lockAt: null,
          releaseId,
          targetSha: cli.sha,
          acquireLock: async () => null,
          releaseLock: async () => {},
          rollback: async () => {},
          onStep: (name, status, details) => console.log(JSON.stringify({ event: "release-step", step: name, status, ...details })),
        });
        console.log(`Build-only ${result.status}; artifact retained at ${artifactDirectory}.`);
      } finally { cleanRehearsal(snapshot, temporaryDirectory); }
    } else {
      const preflightStep = steps.find((step) => step.name === "preflight");
      if (preflightStep) await preflightStep.run();
      console.log("Build-only plan PASS; no backup, restore, build, QA, push, stage or production mutation was performed.");
    }
    process.exit(0);
  }

  if (!cli.execute) {
    // The full plan path only performs read-only host, identity and artifact checks.
    const preflightStep = steps.find((step) => step.name === "preflight");
    if (preflightStep) await preflightStep.run();
    console.log("Full release plan PASS. No backup, restore, build, QA, push, stage or production mutation was performed; rerun with --execute to perform the authorized release.");
    if (localLock) releaseExclusiveReleaseLock(localLock);
    process.exit(0);
  }

  const laterSteps = [
    { name: "push", run: async () => pushExactCommit(cli.sha, source.branch, hotfixPolicy) },
    { name: "deploy-preflight", run: async () => {
      const current = readProductionPreflight(cli.sha);
      if (hotfixPolicy) {
        assertHotfixSourceStillExact(hotfixPolicy);
        assertHotfixAfterPush(hotfixPolicy, { liveSha: current.currentSha, remoteSha: readHotfixRemoteSha() });
      } else {
        if (current.currentSha !== preflight.currentSha) throw new Error("Production SHA changed during local QA/build; candidate deployment was refused.");
        if (cli.expectedCurrentSha && current.currentSha !== cli.expectedCurrentSha) throw new Error("Production SHA changed from the explicit expected baseline.");
      }
      preflight = current;
      releaseState.currentSha = current.currentSha;
      releaseState.preflight = current;
      return { alreadyActive: isAlreadyActive(current.currentSha, cli.sha) };
    } },
    { name: "deploy-backup", run: async () => {
      if (hotfixPolicy) assertHotfixPendingDeployment(hotfixPolicy);
      backup = remoteBackup(cli.sha);
      if (hotfixPolicy && backup.metadata.previousProductionSha !== hotfixPolicy.baselineSha) throw new Error("Hotfix deployment backup baseline changed; refusing stage.");
      if (!snapshotsHaveCompatibleContent(artifact.manifest.sourceSnapshot, backup)) {
        throw new Error("Production CMS data changed after the verified build snapshot; refusing to stage a potentially stale artifact.");
      }
      console.log(JSON.stringify({ event: "deployment-backup-pass", releaseId, targetSha: cli.sha, backupId: backup.backupId, previousSha: backup.metadata.previousProductionSha }));
      return backup;
    } },
    { name: "stage", run: async () => {
      if (hotfixPolicy) assertHotfixPendingDeployment(hotfixPolicy);
      // Artifact-only deployment also needs a private workspace for its manifest/runtime archive.
      temporaryDirectory ??= mkdtempSync(path.join(os.tmpdir(), `irkportal-release-${cli.sha}-`));
      return stageArtifact(cli.sha, backup, artifact, temporaryDirectory, ownerMediaPackage, localLock, releaseId);
    } },
    { name: "migration", run: async () => {
      if (hotfixPolicy) assertHotfixPendingDeployment(hotfixPolicy);
      let result;
      try {
        result = runProductionOwnerExperienceMigration(cli.sha, backup.backupId);
      } catch (error) {
        try {
          cleanupInactiveStagedArtifact(cli.sha, preflight.currentSha);
        } catch (cleanupError) {
          const primary = error instanceof Error ? error.message : "Owner-experience migration failed.";
          const cleanup = cleanupError instanceof Error ? cleanupError.message : "Stage cleanup was not confirmed.";
          throw new Error(primary + "; inactive candidate stage cleanup failed: " + cleanup, { cause: error });
        }
        throw error;
      }
      // Outside cleanup/activation rollback paths: observed drift stops further mutations.
      if (hotfixPolicy) assertHotfixPendingDeployment(hotfixPolicy);
      return result;
    } },
    { name: "activate", run: async () => activateArtifact(cli.sha, backup.backupId) },
    ...(ownerMediaPackage ? [{ name: "owner-photo-import", run: async () => importOwnerPhotos(cli.sha, backup, ownerMediaPackage) }] : []),
    { name: "acceptance", run: async () => postDeployAcceptance(cli.sha, ownerMediaPackage) },
  ];
  const combinedSteps = [...steps, ...laterSteps];
  try {
    const result = await executeReleasePipeline({
      steps: combinedSteps,
      acquireLock: async () => {
        localLock = acquireReleaseLocks(localLockPath, cli.sha, releaseId);
        if (localLock) globalLocalLock = localLock;
        return localLock;
      },
      releaseLock: async (lock) => { releaseReleaseLocks(lock); globalLocalLock = null; },
      rollback: async () => rollback(cli.sha, preflight.currentSha),
      lockAt: hotfixPolicy ? "push" : "deploy-preflight",
      releaseId,
      targetSha: cli.sha,
      onStep: (name, status, details) => console.log(JSON.stringify({ event: "release-step", step: name, status, ...details })),
    });
    if (result.status === "already-active") console.log(`Candidate ${cli.sha} was already active; no second activation was performed.`);
    else {
      if (hotfixPolicy) {
        const confirmed = assertHotfixAfterPush(hotfixPolicy, { liveSha: readHotfixLiveSha(), remoteSha: readHotfixRemoteSha() });
        if (confirmed.status !== "already-active") throw new Error("Hotfix smoke completed but live/remote identity is not the exact target; inspect without automatic recovery.");
      }
      console.log(JSON.stringify({ status: result.status, candidateSha: cli.sha, productionSha: cli.sha, backupId: backup.backupId, artifact: artifact.manifest.artifactSha256, acceptance: result.completed }, null, 2));
      if (ownerMediaPackage) {
        try {
          cleanupOwnerMediaPackage(cli.sha, ownerMediaPackage.count);
        } catch (error) {
          console.error(`Verified owner-media release package retained for safe manual cleanup: ${error instanceof Error ? error.message : "cleanup not confirmed"}`);
        }
      }
    }
    cleanRehearsal(snapshot, temporaryDirectory);
    process.exit(0);
  } catch (error) {
    cleanRehearsal(snapshot, temporaryDirectory);
    throw error;
  }
} catch (error) {
  if (globalLocalLock) releaseExclusiveReleaseLock(globalLocalLock);
  console.error(error instanceof Error ? error.message : "External release failed.");
  process.exitCode = 1;
}
