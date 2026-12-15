#!/usr/bin/env node
import { createHash, randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import {
  closeSync,
  copyFileSync,
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  realpathSync,
  readFileSync,
  readdirSync,
  readSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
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
  hasMigrationActions,
  isValidBackupId,
  nodeRuntimePath,
  validateBuildDiskSpace,
  validateReleaseArtifact,
} from "../lib/external-release-pipeline.mjs";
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
  const parsed = { sha: null, execute: false, buildOnly: false, deployArtifact: false, expectedCurrentSha: null, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (key === "--help" || key === "-h") parsed.help = true;
    else if (key === "--sha") parsed.sha = argv[++index] || null;
    else if (key === "--expected-current-sha") parsed.expectedCurrentSha = argv[++index] || null;
    else if (key === "--execute") parsed.execute = true;
    else if (key === "--build-only") parsed.buildOnly = true;
    else if (key === "--deploy-artifact") parsed.deployArtifact = true;
    else throw new Error(`Unknown release option: ${key}`);
  }
  if (parsed.buildOnly && parsed.deployArtifact) throw new Error("Choose one release mode.");
  return parsed;
}

function requireLinuxRuntime() {
  if (process.platform !== "linux" || os.arch() !== "x64") throw new Error("Run this command inside the supported x64 Linux/WSL environment.");
  if (process.version !== REQUIRED_NODE) throw new Error(`External build runtime must be ${REQUIRED_NODE}.`);
  if (!existsSync(WINDOWS_SSH)) throw new Error("The previously authorized Windows OpenSSH client is unavailable in WSL.");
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
  if (result.status !== 0) {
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

const PM2_SNAPSHOT_SCRIPT = `let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const list=JSON.parse(s);const names=["polezno-production","polezno-staging"];const out=names.map(name=>{const p=list.find(x=>x.name===name);if(!p)return {name};const e=p.pm2_env||{};return {name:p.name,pid:p.pid,pm2_env:{status:e.status,restart_time:e.restart_time,exec_interpreter:e.exec_interpreter,pm_cwd:e.pm_cwd,env:{PORT:e.env?.PORT}}}});process.stdout.write(JSON.stringify(out))}catch{process.exit(2)}})`;

function normalizeRemotePm2Snapshot(serialized) {
  const processes = JSON.parse(serialized);
  return {
    production: normalizePm2Process(processes, "polezno-production"),
    staging: normalizePm2Process(processes, "polezno-staging"),
  };
}

function sshConfig() {
  const key = process.env.IRKPORTAL_SSH_KEY;
  if (!key) throw new Error("Set IRKPORTAL_SSH_KEY to the existing Windows SSH key path; key contents are never read by this tool.");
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

function acquireReleaseLocks(localLockPath, targetSha) {
  const local = acquireExclusiveReleaseLock(localLockPath, targetSha);
  if (!local) return null;
  const token = randomBytes(24).toString("hex");
  try {
    remoteScript(`set -eu\nlock=/var/lock/irkportal-production-release.lock\nmkdir "$lock"\nprintf '%s\\n' '${token}' > "$lock/owner"\nprintf 'REMOTE_LOCK=acquired\\n'\n`);
    return { local, remoteToken: token };
  } catch (error) {
    releaseExclusiveReleaseLock(local);
    throw new Error(`Could not acquire the production release lock: ${error.message}`);
  }
}

function releaseReleaseLocks(handle) {
  if (!handle) return;
  try {
    remoteScript(`set -eu\nlock=/var/lock/irkportal-production-release.lock\ntest -f "$lock/owner"\ntest "$(cat "$lock/owner")" = '${handle.remoteToken}'\nrm "$lock/owner"\nrmdir "$lock"\n`);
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
  return { backupId, metadata };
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
    "scripts/import-owner-requirements-media.mjs",
    "scripts/cms-owner-browser-session.mjs",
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
  const archive = path.join(temporaryDirectory, "candidate-source.tar");
  git(["archive", "--format=tar", "--output", archive, expectedSha, "--", ...sourcePaths]);
  const buildRoot = path.join(temporaryDirectory, "source");
  mkdirSync(buildRoot, { recursive: true, mode: 0o700 });
  run("tar", ["-xf", archive, "-C", buildRoot]);
  return buildRoot;
}

function runBuild(buildDatabaseUrl, buildRoot, expectedSha, ownerMediaPackage, mediaArchive) {
  assertBuildStorage(process.env.IRKPORTAL_ARTIFACT_DIR || path.join("/mnt/d", "AI_WORKSPACE", "Artifacts", "irkportal-releases"));
  const installEnv = {
    PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH || "/usr/bin:/bin"}`,
    HOME: process.env.HOME,
    LANG: process.env.LANG || "C.UTF-8",
    NPM_CONFIG_USERCONFIG: "/dev/null",
    NPM_CONFIG_CACHE: process.env.NPM_CONFIG_CACHE || path.join(os.homedir(), ".npm"),
    CI: "1",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  run("npm", ["ci", "--include=dev", "--no-audit", "--no-fund"], { cwd: buildRoot, env: installEnv, stdio: "inherit" });
  run("node_modules/esbuild/bin/esbuild", [
    "scripts/import-owner-requirements-media.mjs",
    "--bundle",
    "--platform=node",
    "--format=esm",
    "--packages=external",
    "--tsconfig=tsconfig.json",
    "--outfile=scripts/owner-photo-import.bundle.mjs",
  ], { cwd: buildRoot, env: installEnv, stdio: "inherit" });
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
  console.log(`Owner-experience migration rehearsal PASS (${migrationReports.applied.migrations.length} migrations; dry-run, apply, idempotency; existing table row counts preserved).`);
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
  if (process.env.IRKPORTAL_OWNER_BROWSER_ACCEPTANCE === "1") {
    const artifactDirectory = process.env.IRKPORTAL_ARTIFACT_DIR || path.join("/mnt/d", "AI_WORKSPACE", "Artifacts", "irkportal-releases");
    // The isolated browser rehearsal must exercise the same CMS -> revalidation -> public page flow
    // as production, but it must never inherit or require the production revalidation secret.
    const ownerBrowserRevalidateSecret = randomBytes(32).toString("hex");
    run(process.execPath, ["--import", "tsx/esm", "scripts/cms-owner-browser-session.mjs"], {
      cwd: buildRoot,
      env: {
        ...env,
        DATABASE_URL: buildDatabaseUrl,
        PAYLOAD_SECRET: randomBytes(32).toString("hex"),
        REVALIDATE_SECRET: ownerBrowserRevalidateSecret,
        PAYLOAD_ROOT: buildRoot,
        NODE_ENV: "production",
        NEXT_PUBLIC_SERVER_URL: "http://127.0.0.1:3339",
        REVALIDATE_BASE_URL: "http://127.0.0.1:3339",
        IRKPORTAL_RELEASE_SHA: expectedSha,
        IRKPORTAL_OWNER_E2E_CONTROL_ROOT: path.join(artifactDirectory, "qa-owner-browser"),
        IRKPORTAL_OWNER_E2E_MEDIA_ARCHIVE: mediaArchive,
        IRKPORTAL_OWNER_E2E_MEDIA_PACKAGE: ownerMediaPackage.directory,
        IRKPORTAL_OWNER_E2E_PORT: "3339",
      },
      stdio: "inherit",
      timeout: 30 * 60 * 1000,
    });
  }
  const status = git(["status", "--porcelain", "--untracked-files=all"]).stdout.trim();
  if (status) throw new Error("The exact source checkout changed during type generation/build.");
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

function validateMediaReferences(buildOutput, mediaArchive, rehearsalMediaDirectory) {
  const mediaFiles = new Set(run("tar", ["-tzf", mediaArchive]).stdout.split(/\r?\n/).map((item) => item.trim().split("/").at(-1)).filter(Boolean));
  if (existsSync(rehearsalMediaDirectory)) {
    for (const filename of readdirSync(rehearsalMediaDirectory)) mediaFiles.add(filename);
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

function createArtifact(expectedSha, backup, tempDirectory, mediaArchive, buildRoot, ownerMediaPackage) {
  const identityPath = path.join(buildRoot, ".next", "release-identity.json");
  const identity = JSON.parse(readFileSync(identityPath, "utf8"));
  const lockHash = sha256Sync(path.join(buildRoot, "package-lock.json"));
  const runtimeVersion = run(path.join(RUNTIME_SOURCE_ROOT, "bin", "node"), ["--version"]).stdout.trim();
  if (runtimeVersion !== REQUIRED_NODE) throw new Error("The isolated release build runtime is incompatible.");
  const sourceRoots = ["app", "components", "lib", "payload", "public", "types"];
  const rootFiles = ["ecosystem.production.cjs", "middleware.ts", "next.config.ts", "payload.config.ts", "package.json", "package-lock.json", "postcss.config.mjs", "tsconfig.json", "payload-types.ts"];
  const operationalScripts = [
    "scripts/backup-db.sh", "scripts/backup-media.sh", "scripts/backup-phase-a-predeploy.sh",
    "scripts/check-prod-health.mjs", "scripts/cleanup-single-directory-production.mjs",
    "scripts/deploy-single-directory.mjs", "scripts/release-smoke.mjs",
    "scripts/rollback-single-directory-production.mjs", "scripts/write-release-identity.mjs",
    "scripts/migrate-owner-experience.mjs",
  ];
  const tracked = new Set(git(["ls-tree", "-r", "--name-only", expectedSha]).stdout.split(/\r?\n/));
  const sourcePaths = [...sourceRoots, ...rootFiles, ...operationalScripts, "docs/owner-content/licensed-city-media/manifest.json", "docs/owner-content/licensed-city-media/art-direction.json"]
    .filter((entry) => tracked.has(entry) || [...tracked].some((file) => file.startsWith(`${entry}/`)));
  const sourceArchive = path.join(tempDirectory, "tracked-source.tar");
  git(["archive", "--format=tar", "--output", sourceArchive, expectedSha, "--", ...sourcePaths]);
  const artifactRoot = path.join(tempDirectory, "artifact");
  mkdirSync(artifactRoot, { recursive: true, mode: 0o700 });
  run("tar", ["-xf", sourceArchive, "-C", artifactRoot]);
  writeFileSync(
    path.join(artifactRoot, "scripts/owner-photo-import.bundle.mjs"),
    readFileSync(path.join(buildRoot, "scripts/owner-photo-import.bundle.mjs")),
    { mode: 0o600, flag: "wx" },
  );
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
  );
  const bundlePath = path.join(tempDirectory, `irkportal-${expectedSha}.tar.gz`);
  run("tar", ["-czf", bundlePath, "-C", artifactRoot, "."]);
  const bundleSha256 = sha256Sync(bundlePath);
  validateReleaseArtifact({ expectedSha, identity, expectedChecksum: bundleSha256, actualChecksum: sha256Sync(bundlePath) });
  const manifest = {
    schemaVersion: 1,
    project: "irkportal",
    commitSha: expectedSha,
    buildTimestamp: identity.buildTimestamp,
    nodeVersion: runtimeVersion,
    platform: process.platform,
    architecture: os.arch(),
    buildStatus: "PASS",
    lockfileSha256: lockHash,
    artifactSha256: bundleSha256,
    artifactBytes: statSync(bundlePath).size,
    artifactExpandedBytes: directoryBytes(artifactRoot),
    runtimeBytes: directoryBytes(RUNTIME_SOURCE_ROOT),
    sourceSnapshot: { backupId: backup.backupId, productionSha: backup.previousProductionSha, database: PRODUCTION_DB },
    mediaReferences: mediaCheck,
    ownerMedia: { count: ownerMediaPackage.count, packageSha256: ownerMediaPackage.sha256 },
  };
  const manifestPath = `${bundlePath}.manifest.json`;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  return { bundlePath, manifestPath, artifactRoot, manifest };
}

function pushExactCommit(expectedSha, branch) {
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

function streamToRemoteFile(localPath, remotePath) {
  return new Promise((resolve, reject) => {
    const processHandle = spawn(WINDOWS_SSH, [...sshConfig(), `root@${HOST}`, `cat > ${remotePath}`], { stdio: ["pipe", "ignore", "pipe"] });
    let stderr = "";
    processHandle.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    const input = createReadStream(localPath);
    input.on("error", reject);
    processHandle.stdin.on("error", reject);
    processHandle.on("error", reject);
    processHandle.on("close", (code) => code === 0 ? resolve() : reject(new Error(`SSH artifact transfer failed (${code}). ${stderr.trim()}`)));
    input.pipe(processHandle.stdin);
  });
}

async function stageArtifact(expectedSha, backup, artifact, temporaryDirectory, ownerMediaPackage) {
  const bundleRemote = `/var/www/.polezno-transfer-${expectedSha}.tar.gz`;
  const runtimeRemote = `/var/www/.irkportal-node-runtime-${expectedSha}.tar.gz`;
  const ownerMediaRemote = `/var/www/.irkportal-owner-media-${expectedSha}.tar.gz`;
  const ownerMediaDirectory = `/var/www/polezno-shared/.owner-media-${expectedSha}`;
  const manifestRemote = `/var/www/polezno-shared/releases/${expectedSha}.json`;
  const manifestPending = `/var/www/.irkportal-manifest-${expectedSha}.json`;
  const runtimeArchive = path.join(temporaryDirectory, "node-v22.23.5-runtime.tar.gz");
  const runtimeSha = `${runtimeArchive}.sha256`;
  run("tar", ["-czf", runtimeArchive, "-C", "/opt", "node-22.23.5"]);
  writeFileSync(runtimeSha, `${sha256Sync(runtimeArchive)}  node-v22.23.5-runtime.tar.gz\n`, { mode: 0o600, flag: "wx" });
  const manifestTemp = path.join(temporaryDirectory, "release-manifest.json");
  writeFileSync(manifestTemp, `${JSON.stringify(artifact.manifest, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  try {
    await streamToRemoteFile(artifact.bundlePath, bundleRemote);
    await streamToRemoteFile(runtimeArchive, runtimeRemote);
    if (ownerMediaPackage) await streamToRemoteFile(ownerMediaPackage.bundlePath, ownerMediaRemote);
    await streamToRemoteFile(manifestTemp, manifestPending);

    const bundleHash = artifact.manifest.artifactSha256;
    const runtimeHash = sha256Sync(runtimeArchive);
    const minimumFree = calculateMinimumStageFreeBytes({
      artifactExpandedBytes: artifact.manifest.artifactExpandedBytes,
      runtimeBytes: artifact.manifest.runtimeBytes,
    }) + (ownerMediaPackage ? statSync(ownerMediaPackage.bundlePath).size : 0);
    const ownerMediaPreflight = ownerMediaPackage
      ? `test ! -e "${ownerMediaDirectory}"\ntest "$(sha256sum "${ownerMediaRemote}" | awk '{print $1}')" = "${ownerMediaPackage.sha256}"\n`
      : "";
    const storagePreflight = remoteScript(`set -eu\ntest "$(hostname)" = "${HOSTNAME}"\ntest ! -e "/var/www/.polezno-stage-${expectedSha}"\n${ownerMediaPreflight}free="$(df -B1 --output=avail /var/www | tail -n 1 | tr -d ' ')"\ntest "$free" -ge "${minimumFree}"\nprintf 'FREE_BYTES=%s\\n' "$free"\n`).stdout;
    if (!storagePreflight.includes("FREE_BYTES=")) throw new Error("Production storage preflight did not report sufficient space.");
    const ownerMediaStage = ownerMediaPackage
      ? `test "$(sha256sum "${ownerMediaRemote}" | awk '{print $1}')" = "${ownerMediaPackage.sha256}"
mkdir -m 700 "${ownerMediaDirectory}"
tar -xzf "${ownerMediaRemote}" -C "${ownerMediaDirectory}"
chown -R deploy:deploy "${ownerMediaDirectory}"
chmod -R u+rwX,go-rwx "${ownerMediaDirectory}"
test "$(cat "${ownerMediaDirectory}/release-sha.txt")" = "${expectedSha}"
test "$(find "${ownerMediaDirectory}" -maxdepth 1 -type f -name '*.webp' | wc -l)" -eq "${ownerMediaPackage.count}"
`
      : "";
    const script = `set -euo pipefail
test "$(hostname)" = "${HOSTNAME}"
stage="/var/www/.polezno-stage-${expectedSha}"
test ! -e "$stage"
test "$(sha256sum "${bundleRemote}" | awk '{print $1}')" = "${bundleHash}"
free="$(df -B1 --output=avail /var/www | tail -n 1 | tr -d ' ')"
required=$(( ${artifact.manifest.artifactExpandedBytes} + 1610612736 ))
required=$(( required + ${ownerMediaPackage ? statSync(ownerMediaPackage.bundlePath).size : 0} ))
test "$free" -ge "$required"
runtime="/var/www/polezno-shared/runtime/node-v22.23.5"
mkdir -p /var/www/polezno-shared/runtime /var/www/polezno-shared/releases
if test -e "$runtime"; then test "$("$runtime/bin/node" --version)" = "${REQUIRED_NODE}"; else
  runtime_tmp="/var/www/polezno-shared/runtime/.node-${expectedSha}"
  test ! -e "$runtime_tmp"
  test "$(sha256sum "${runtimeRemote}" | awk '{print $1}')" = "${runtimeHash}"
  mkdir -m 755 "$runtime_tmp"
  tar -xzf "${runtimeRemote}" -C "$runtime_tmp" --strip-components=1
  test "$("$runtime_tmp/bin/node" --version)" = "${REQUIRED_NODE}"
  mv "$runtime_tmp" "$runtime"
  chown -R root:root "$runtime"
  find "$runtime" -type d -exec chmod 755 {} +
  find "$runtime" -type f -perm /111 -exec chmod 755 {} +
  find "$runtime" -type f ! -perm /111 -exec chmod 644 {} +
fi
mkdir -m 755 "$stage"
tar -xzf "${bundleRemote}" -C "$stage"
${ownerMediaStage}
printf '%s\\n' '${expectedSha}' > "$stage/.phase-a-source-sha"
chown -R deploy:deploy "$stage"
ln -s /var/www/polezno-shared/env/production.env "$stage/.env.production"
mkdir -p "$stage/public"
test ! -e "$stage/public/media"
ln -s /var/www/polezno-shared/media "$stage/public/media"
test -r "$stage/.env.production"
test -d "$stage/public/media"
test "$("$runtime/bin/node" --version)" = "${REQUIRED_NODE}"
test "$(cat "$stage/.phase-a-source-sha")" = "${expectedSha}"
test "$("/usr/bin/node" -e 'const x=require(process.argv[1]); if(x.commitSha!==process.argv[2]) process.exit(1); process.stdout.write(x.commitSha)' "$stage/.next/release-identity.json" '${expectedSha}')" = "${expectedSha}"
test ! -e "${manifestRemote}"
mv "${manifestPending}" "${manifestRemote}"
rm -f "${bundleRemote}" "${runtimeRemote}" "${ownerMediaRemote}"
printf 'STAGED_SHA=%s\\n' '${expectedSha}'
printf 'STAGE_PATH=%s\\n' "$stage"
printf 'NODE_VERSION=%s\\n' "$("$runtime/bin/node" --version)"
`;
    const output = remoteScript(script).stdout;
    if (!output.includes(`STAGED_SHA=${expectedSha}`) || !output.includes(`NODE_VERSION=${REQUIRED_NODE}`)) throw new Error("Artifact stage identity or Node runtime verification failed.");
    return { status: "staged", stagePath: `/var/www/.polezno-stage-${expectedSha}`, ownerMediaDirectory: ownerMediaPackage ? ownerMediaDirectory : null, backupId: backup.backupId };
  } catch (error) {
    try { remoteScript(`set -eu\nrm -f -- "${bundleRemote}" "${runtimeRemote}" "${ownerMediaRemote}" "${manifestPending}"\n`); } catch {}
    throw error;
  }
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

function rehearseOwnerExperienceMigration(databaseUrl, buildRoot) {
  const before = runOwnerExperienceMigration(databaseUrl, buildRoot);
  if (!hasMigrationActions(before, { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["apply", "already-applied"], expectedCount: 2 })) {
    throw new Error("Owner-experience migration rehearsal found an inconsistent schema state.");
  }
  const applied = runOwnerExperienceMigration(databaseUrl, buildRoot, { apply: true });
  if (!hasMigrationActions(applied, { status: "CMS_OWNER_MIGRATION_APPLY_PASS", actions: ["applied", "already-applied"], expectedCount: 2 })) {
    throw new Error("Owner-experience migration rehearsal did not apply or verify every migration.");
  }
  const after = runOwnerExperienceMigration(databaseUrl, buildRoot);
  if (!hasMigrationActions(after, { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["already-applied"], expectedCount: 2 })) {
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
  const command = `set -euo pipefail\ntest "$(hostname)" = "${HOSTNAME}"\ntest -r "${stageDirectory}/.env.production"\ntest -r "${migrationScript}"\ncd "${stageDirectory}"\nrun_migration() { NODE_ENV=production PAYLOAD_ROOT="${stageDirectory}" "${runtime}" --env-file="${stageDirectory}/.env.production" "${migrationScript}" ${commonArgs} "$@"; }\nrun_migration\nrun_migration --apply\nrun_migration`;
  const output = remoteScript(command).stdout;
  const reports = output.split(/\r?\n/u)
    .filter((line) => line.startsWith("{\"status\":\"CMS_OWNER_MIGRATION_"))
    .map((line) => JSON.parse(line));
  if (reports.length !== 3 ||
      !hasMigrationActions(reports[0], { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["apply", "already-applied"], expectedCount: 2 }) ||
      !hasMigrationActions(reports[1], { status: "CMS_OWNER_MIGRATION_APPLY_PASS", actions: ["applied", "already-applied"], expectedCount: 2 }) ||
      !hasMigrationActions(reports[2], { status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", actions: ["already-applied"], expectedCount: 2 })) {
    throw new Error("Guarded production owner-experience migration did not pass dry-run/apply/idempotency checks.");
  }
  return { status: "production-migration-pass", migrations: reports[1].appliedLedgerEntries };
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
    const response = await fetch(`${SITE_URL}${route}`, { cache: "no-store", redirect: "follow" });
    if (response.status < 200 || response.status >= 400) throw new Error(`Production route ${route} returned HTTP ${response.status}.`);
    results.push({ route, status: response.status });
  }
  const sitemap = await (await fetch(`${SITE_URL}/sitemap.xml`, { cache: "no-store" })).text();
  for (const route of ["/passport", "/explore/ulitsa-karla-marksa-istoriya", "/explore/derevyannyi-irkutsk-nalichniki", "/explore/mauritanskii-zamok-irkutsk-muzei"]) {
    if (!sitemap.includes(route)) throw new Error(`Sitemap is missing published route ${route}.`);
  }
  if (/draft|preview/i.test(sitemap)) throw new Error("Sitemap contains a draft or preview reference.");
  if (ownerMediaPackage) {
    const listResponse = await fetch(`${SITE_URL}/explore/photos`, { cache: "no-store" });
    const photoIndex = await listResponse.text();
    const selection = JSON.parse(readFileSync(path.join(ownerMediaPackage.directory, "photo-selection.json"), "utf8"));
    if (!listResponse.ok || !hasReviewedOwnerPhotoCredits(photoIndex, selection.sources)) {
      throw new Error("Published owner photo index is missing the reviewed photographer credits.");
    }
    for (const photo of selection.assets) {
      const response = await fetch(`${SITE_URL}/explore/photos/${encodeURIComponent(photo.id)}`, { cache: "no-store" });
      const page = await response.text();
      const photographer = resolveOwnerPhotoPhotographer(photo, selection.sources);
      if (!response.ok || !containsVisibleText(page, photographer) || !containsVisibleText(page, photo.title)) {
        throw new Error(`Published owner photo or attribution is unavailable: ${photo.id}.`);
      }
    }
    const home = await (await fetch(SITE_URL, { cache: "no-store" })).text();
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
  console.log(`IrkPortal external release pipeline\n\n  npm run release:production -- --sha <full-sha>\n  npm run release:production -- --sha <full-sha> --execute\n  npm run release:production -- --sha <full-sha> --build-only --execute\n  npm run release:production -- --sha <full-sha> --deploy-artifact --execute\n\nDry-run is the default. Requires Linux/WSL Node ${REQUIRED_NODE}, the existing SSH key path in IRKPORTAL_SSH_KEY, and strict host-key verification. No build runs on the production VPS.`);
}

let releaseState = { currentSha: null, preflight: null };
let globalLocalLock = null;
const cli = parseArgs(process.argv.slice(2));
if (cli.help) printHelp();
else try {
  requireLinuxRuntime();
  if (!cli.sha || !SHA_PATTERN.test(cli.sha)) throw new Error("Pass --sha with the exact full candidate SHA.");
  if (cli.expectedCurrentSha && !SHA_PATTERN.test(cli.expectedCurrentSha)) throw new Error("--expected-current-sha must be a full SHA.");
  const source = assertCleanExactSource(cli.sha);
  const artifactDirectory = process.env.IRKPORTAL_ARTIFACT_DIR || path.join("/mnt/d", "AI_WORKSPACE", "Artifacts", "irkportal-releases");
  let temporaryDirectory = null;
  let snapshot = null;
  let backup = null;
  let artifact = null;
  let buildRoot = null;
  let ownerMediaPackage = null;
  let localLock = null;
  let preflight = null;
  const localLockPath = path.join(os.tmpdir(), `irkportal-release-${cli.sha}.lock`);

  const steps = [];
  if (!cli.deployArtifact) {
    assertBuildStorage(artifactDirectory);
    steps.push({ name: "preflight", run: async () => {
      preflight = readProductionPreflight(cli.sha);
      releaseState.currentSha = preflight.currentSha;
      releaseState.preflight = preflight;
      if (cli.expectedCurrentSha && preflight.currentSha !== cli.expectedCurrentSha) throw new Error("Production SHA changed from the explicit expected baseline.");
      if (isAlreadyActive(preflight.currentSha, cli.sha)) return { alreadyActive: true, currentSha: preflight.currentSha };
      console.log(JSON.stringify({ mode: cli.execute ? "execute" : "plan", source, production: preflight, targetSha: cli.sha, branchTarget: PRODUCTION_BRANCH }));
      return { alreadyActive: false };
    } });
    steps.push({ name: "backup", run: async () => {
      backup = remoteBackup(cli.sha);
      console.log(`Fresh backup verified: ${backup.backupId}; previous SHA ${backup.metadata.previousProductionSha}.`);
      return backup;
    } });
    steps.push({ name: "restore", run: async () => {
      temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), `irkportal-release-${cli.sha}-`));
      const id = backup.backupId;
      const remoteBase = `/var/backups/polezno`;
      const names = [`polezno_${id}.dump`, `polezno_${id}.dump.sha256`, `polezno_media_${id}.tar.gz`, `polezno_media_${id}.tar.gz.sha256`];
      await Promise.all(names.map((name) => streamRemoteFile(`${remoteBase}/${name}`, path.join(temporaryDirectory, name))));
      snapshot = restoreSnapshot(temporaryDirectory, id, (created) => { snapshot = created; });
      console.log(`Production backup restored to disposable ${snapshot.database}; user and lead table data excluded.`);
      return { database: snapshot.database };
    } });
    steps.push({ name: "build", run: async () => {
      buildRoot = prepareBuildSource(cli.sha, temporaryDirectory);
      ownerMediaPackage = prepareOwnerMediaPackage(cli.sha, temporaryDirectory);
      runBuild(
        snapshot.url,
        buildRoot,
        cli.sha,
        ownerMediaPackage,
        path.join(temporaryDirectory, `polezno_media_${backup.backupId}.tar.gz`),
      );
      return { status: "build-pass" };
    } });
    steps.push({ name: "artifact", run: async () => {
      artifact = createArtifact(cli.sha, backup.metadata, temporaryDirectory, path.join(temporaryDirectory, `polezno_media_${backup.backupId}.tar.gz`), buildRoot, ownerMediaPackage);
      mkdirSync(artifactDirectory, { recursive: true, mode: 0o700 });
      run("cp", ["-a", artifact.bundlePath, path.join(artifactDirectory, path.basename(artifact.bundlePath))]);
      run("cp", ["-a", artifact.manifestPath, path.join(artifactDirectory, path.basename(artifact.manifestPath))]);
      const ownerMediaArtifact = path.join(artifactDirectory, path.basename(ownerMediaPackage.bundlePath));
      if (existsSync(ownerMediaArtifact)) {
        if (sha256Sync(ownerMediaArtifact) !== ownerMediaPackage.sha256) {
          throw new Error("An existing owner media artifact for this SHA has a different checksum.");
        }
      } else {
        writeFileSync(ownerMediaArtifact, readFileSync(ownerMediaPackage.bundlePath), { mode: 0o600, flag: "wx" });
      }
      console.log(`Linux artifact verified: ${artifact.manifest.artifactSha256} (${artifact.manifest.artifactBytes} bytes).`);
      return artifact.manifest;
    } });
  } else {
    if (!cli.execute) {
      assertCleanExactSource(cli.sha);
      console.log(`Artifact-deploy plan for ${cli.sha}; no server changes.`);
      process.exit(0);
    }
    const bundlePath = path.join(artifactDirectory, `irkportal-${cli.sha}.tar.gz`);
    const manifestPath = `${bundlePath}.manifest.json`;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const expectedHash = manifest.artifactSha256;
    if (!HASH_PATTERN.test(expectedHash || "") || sha256Sync(bundlePath) !== expectedHash || manifest.commitSha !== cli.sha || manifest.buildStatus !== "PASS") throw new Error("Local artifact manifest/checksum does not match target SHA.");
    assertCleanExactSource(cli.sha);
    preflight = readProductionPreflight(cli.sha);
    if (cli.expectedCurrentSha && preflight.currentSha !== cli.expectedCurrentSha) {
      throw new Error("Production SHA changed from the explicit expected baseline.");
    }
    if (manifest.sourceSnapshot?.productionSha !== preflight.currentSha) {
      throw new Error("The verified artifact backup snapshot no longer matches the current production SHA.");
    }
    releaseState.currentSha = preflight.currentSha;
    releaseState.preflight = preflight;
    if (!isValidBackupId(manifest.sourceSnapshot.backupId)) throw new Error("Artifact manifest contains an invalid backup identity.");
    backup = { backupId: manifest.sourceSnapshot.backupId, metadata: { ...manifest.sourceSnapshot, server: HOSTNAME, targetReleaseSha: cli.sha, previousProductionSha: preflight.currentSha, database: PRODUCTION_DB } };
    if (backup.metadata.backupId !== backup.backupId || backup.metadata.previousProductionSha !== preflight.currentSha) throw new Error("Prebuilt artifact backup snapshot no longer matches the live production SHA.");
    temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), `irkportal-release-${cli.sha}-`));
    if (manifest.ownerMedia) {
      ownerMediaPackage = loadOwnerMediaPackage(cli.sha, artifactDirectory, temporaryDirectory, manifest.ownerMedia);
    }
    artifact = { bundlePath, manifestPath, manifest };
    steps.push({ name: "preflight", run: async () => {
      const current = readProductionPreflight(cli.sha);
      if (current.currentSha !== preflight.currentSha) throw new Error("Production SHA changed while waiting to acquire the release lock.");
      preflight = current;
      releaseState.currentSha = current.currentSha;
      releaseState.preflight = current;
      return { alreadyActive: isAlreadyActive(current.currentSha, cli.sha) };
    } });
    steps.push({ name: "backup", run: async () => ({ backupId: backup.backupId }) });
    steps.push({ name: "restore", run: async () => ({ status: "verified-at-build" }) });
    steps.push({ name: "build", run: async () => ({ status: "reused-verified-artifact" }) });
    steps.push({ name: "artifact", run: async () => ({ sha256: expectedHash }) });
  }

  if (cli.buildOnly) {
    if (cli.execute) {
      try {
        const result = await executeReleasePipeline({
          steps,
          acquireLock: async () => {
            localLock = acquireReleaseLocks(localLockPath, cli.sha);
            if (localLock) globalLocalLock = localLock;
            return localLock;
          },
          releaseLock: async (lock) => { releaseReleaseLocks(lock); globalLocalLock = null; },
          rollback: async () => {},
          onStep: (name, status) => console.log(`${name}: ${status}`),
        });
        console.log(`Build-only ${result.status}; artifact retained at ${artifactDirectory}.`);
      } finally { cleanRehearsal(snapshot, temporaryDirectory); }
    }
    process.exit(0);
  }

  if (!cli.execute) {
    // The full plan path only performs read-only host, identity and artifact checks.
    const preflightStep = steps.find((step) => step.name === "preflight");
    if (preflightStep) await preflightStep.run();
    console.log("Full release plan PASS. No backup, restore, push, stage or production mutation was performed; rerun with --execute to perform the authorized release.");
    if (localLock) releaseExclusiveReleaseLock(localLock);
    process.exit(0);
  }

  const laterSteps = [
    { name: "push", run: async () => pushExactCommit(cli.sha, source.branch) },
    { name: "stage", run: async () => stageArtifact(cli.sha, backup, artifact, temporaryDirectory, ownerMediaPackage) },
    { name: "migration", run: async () => {
      try {
        return runProductionOwnerExperienceMigration(cli.sha, backup.backupId);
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
        localLock = acquireReleaseLocks(localLockPath, cli.sha);
        if (localLock) globalLocalLock = localLock;
        return localLock;
      },
      releaseLock: async (lock) => { releaseReleaseLocks(lock); globalLocalLock = null; },
      rollback: async () => rollback(cli.sha, preflight.currentSha),
      onStep: (name, status) => console.log(`${name}: ${status}`),
    });
    if (result.status === "already-active") console.log(`Candidate ${cli.sha} was already active; no second activation was performed.`);
    else {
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
