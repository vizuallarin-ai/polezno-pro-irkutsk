#!/usr/bin/env node
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { getPayload } from "payload";
import { assertDisposableDatabaseUrl } from "../lib/build-database-guard.ts";

const databaseUrl = process.env.DATABASE_URL?.trim() || "";
assertDisposableDatabaseUrl(databaseUrl);
const databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
assert.match(databaseName, /^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u);

const expectedSha = process.env.IRKPORTAL_RELEASE_SHA?.trim() || "";
assert.match(expectedSha, /^[0-9a-f]{40}$/u);
const payloadSecret = process.env.PAYLOAD_SECRET?.trim() || "";
assert.ok(payloadSecret.length >= 32, "A temporary Payload secret is required.");
const revalidateSecret = process.env.REVALIDATE_SECRET?.trim() || "";
assert.ok(revalidateSecret.length >= 32, "A temporary revalidation secret is required for the isolated browser acceptance.");
const port = Number(process.env.IRKPORTAL_OWNER_E2E_PORT || 0);
assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535);
const controlRootValue = process.env.IRKPORTAL_OWNER_E2E_CONTROL_ROOT?.trim() || "";
assert.ok(controlRootValue, "A dedicated QA control directory is required.");
const controlRoot = path.resolve(controlRootValue);
assert.ok(!controlRoot.startsWith(`${path.resolve(process.cwd())}${path.sep}`), "QA credentials must be stored outside the build source.");
const controlDirectory = path.join(controlRoot, `${expectedSha}-${randomBytes(6).toString("hex")}`);
const credentialPath = path.join(controlDirectory, "browser-login.json");
const resultPath = path.join(controlDirectory, "result");
const projectRoot = process.cwd();
const mediaArchive = path.resolve(process.env.IRKPORTAL_OWNER_E2E_MEDIA_ARCHIVE || "");
const mediaPackage = path.resolve(process.env.IRKPORTAL_OWNER_E2E_MEDIA_PACKAGE || "");

assert.ok(existsSync(mediaArchive), "The verified production media archive is unavailable.");
assert.ok(existsSync(path.join(mediaPackage, "photo-selection.json")), "The verified owner-photo selection is unavailable.");
process.env.DATABASE_URL = databaseUrl;
process.env.PAYLOAD_SECRET = payloadSecret;
process.env.PAYLOAD_ROOT = projectRoot;
process.env.NODE_ENV = "production";

let server;
let payload;
let serverExit = null;
let createdControlRoot = false;

function referencedMediaFilenames() {
  const filenames = new Set();
  const roots = [
    path.join(projectRoot, ".next/server/app"),
    path.join(projectRoot, ".next/server/pages"),
  ].filter(existsSync);
  const scan = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        scan(full);
      } else if (/(?:\.html|\.json|\.txt|\.rsc|\.body)$/iu.test(entry.name)) {
        const content = readFileSync(full, "utf8");
        for (const match of content.matchAll(/api\/media\/file\/([^?\/#"'<>\s\\]+)/giu)) {
          let filename;
          try {
            filename = decodeURIComponent(match[1]);
          } catch {
            filename = match[1];
          }
          if (!/^[a-z0-9._-]+$/iu.test(filename)) throw new Error("A built page contains an unsafe media filename.");
          filenames.add(filename);
        }
      }
    }
  };
  for (const root of roots) scan(root);
  return filenames;
}

function materializeRequiredMedia(mediaDirectory) {
  const requested = referencedMediaFilenames();
  const archiveEntries = execFileSync("tar", ["-tzf", mediaArchive], { encoding: "utf8", maxBuffer: 128 * 1024 * 1024 })
    .split(/\r?\n/u)
    .filter(Boolean);
  const membersByFilename = new Map();
  for (const entry of archiveEntries) {
    const normalized = entry.replace(/^\.\//u, "");
    const parts = normalized.split(/[\\/]/u);
    if (path.posix.isAbsolute(normalized) || parts.some((part) => part === "..") || normalized.includes("\n")) {
      throw new Error("The production media archive contains an unsafe member path.");
    }
    const filename = parts.at(-1);
    if (!filename || !/^[a-z0-9._-]+$/iu.test(filename)) continue;
    const matches = membersByFilename.get(filename) || [];
    matches.push(normalized);
    membersByFilename.set(filename, matches);
  }

  const members = [];
  for (const filename of requested) {
    if (existsSync(path.join(mediaDirectory, filename))) continue;
    const matches = membersByFilename.get(filename) || [];
    if (matches.length !== 1) throw new Error(`The isolated preview media archive has ${matches.length} matches for ${filename}.`);
    members.push(matches[0]);
  }
  if (members.length) {
    const memberListPath = path.join(controlDirectory, "media-members.txt");
    writeFileSync(memberListPath, `${members.join("\n")}\n`, { flag: "wx", mode: 0o600 });
    execFileSync("tar", ["-xzf", mediaArchive, "--directory", mediaDirectory, "--no-same-owner", "--no-same-permissions", "--files-from", memberListPath], { stdio: "ignore" });
    rmSync(memberListPath, { force: true });
  }

  const locate = (directory, filename) => {
    const found = [];
    const walk = (current) => {
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name === filename) found.push(full);
      }
    };
    walk(directory);
    return found;
  };
  for (const filename of requested) {
    const destination = path.join(mediaDirectory, filename);
    if (existsSync(destination)) continue;
    const matches = locate(mediaDirectory, filename);
    assert.equal(matches.length, 1, `The extracted media archive must contain exactly one ${filename}.`);
    copyFileSync(matches[0], destination);
  }
  return { referencedFiles: requested.size, extractedFiles: members.length };
}

async function waitForApplication(baseUrl) {
  const deadline = Date.now() + 120_000;
  let lastStatus = "not-started";
  while (Date.now() < deadline) {
    if (serverExit) throw new Error(`The isolated preview process exited early (${serverExit}).`);
    try {
      const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(4_000) });
      lastStatus = `HTTP ${response.status}`;
      if (response.ok) {
        const health = await response.json();
        if (health?.project === "irkportal" && health?.status === "ok" && health?.database === "up") return;
      }
    } catch {
      // The process may need a short warm-up after starting.
    }
    await delay(1_000);
  }
  throw new Error(`The isolated application did not become healthy (${lastStatus}).`);
}

async function stopServer() {
  if (!server || server.exitCode !== null) return;
  server.kill("SIGTERM");
  const stopped = await Promise.race([
    new Promise((resolve) => server.once("exit", () => resolve(true))),
    delay(8_000).then(() => false),
  ]);
  if (!stopped && server.exitCode === null) {
    server.kill("SIGKILL");
    await Promise.race([
      new Promise((resolve) => server.once("exit", resolve)),
      delay(2_000),
    ]);
  }
}

async function waitForBrowserResult() {
  const deadline = Date.now() + 30 * 60 * 1000;
  while (Date.now() < deadline) {
    if (serverExit) throw new Error(`The isolated preview process exited during browser acceptance (${serverExit}).`);
    if (existsSync(resultPath)) {
      const result = readFileSync(resultPath, "utf8").trim();
      if (result === "PASS") return;
      throw new Error("The browser acceptance did not report PASS; the disposable database will be discarded.");
    }
    await delay(1_000);
  }
  throw new Error("The isolated browser acceptance session expired; no deployment action was taken.");
}

try {
  createdControlRoot = !existsSync(controlRoot);
  mkdirSync(controlRoot, { recursive: true, mode: 0o700 });
  mkdirSync(controlDirectory, { recursive: false, mode: 0o700 });
  console.log("OWNER_BROWSER_E2E_PHASE=control-ready");

  const { default: config } = await import("../payload.config.ts");
  console.log("OWNER_BROWSER_E2E_PHASE=payload-config-loaded");
  payload = await getPayload({ config });
  console.log("OWNER_BROWSER_E2E_PHASE=payload-connected");
  const users = await payload.find({ collection: "users", limit: 1, overrideAccess: true });
  assert.equal(users.totalDocs, 0, "The sanitized rehearsal database must contain no pre-existing users.");
  console.log("OWNER_BROWSER_E2E_PHASE=empty-test-user-table-confirmed");

  const email = `owner-e2e-${randomBytes(8).toString("hex")}@example.invalid`;
  const password = randomBytes(32).toString("base64url");
  await payload.create({
    collection: "users",
    overrideAccess: true,
    context: { bypassDeleteGuards: true },
    data: { email, password, role: "admin", name: "Временный редактор приёмки" },
  });
  console.log("OWNER_BROWSER_E2E_PHASE=temporary-admin-created");
  await payload.destroy();
  payload = undefined;
  console.log("OWNER_BROWSER_E2E_PHASE=payload-connection-closed");

  const mediaDirectory = path.join(projectRoot, "public/media");
  mkdirSync(mediaDirectory, { recursive: true });
  const mediaReport = materializeRequiredMedia(mediaDirectory);
  console.log("OWNER_BROWSER_E2E_PHASE=required-media-ready");

  const selection = JSON.parse(readFileSync(path.join(mediaPackage, "photo-selection.json"), "utf8"));
  assert.ok(Array.isArray(selection.assets), "Owner photo selection is malformed.");
  let overlaidOwnerMedia = 0;
  for (const asset of selection.assets) {
    assert.ok(typeof asset.filename === "string" && /^[a-z0-9._-]+$/iu.test(asset.filename));
    const source = path.join(mediaPackage, asset.filename);
    const target = path.join(mediaDirectory, asset.filename);
    assert.ok(existsSync(source), `The verified owner-photo derivative is missing: ${asset.id}`);
    assert.notEqual(path.resolve(source), path.resolve(target), "Owner media overlays must stay inside the isolated build copy.");
    // The CMS import rehearsal creates these selected assets from the verified package.
    // Replace stale same-name files only in this disposable build copy; deep equality
    // on mismatching Buffers also produces an unbounded assertion diff on large images.
    copyFileSync(source, target);
    overlaidOwnerMedia += 1;
  }
  console.log(`OWNER_BROWSER_E2E_PHASE=owner-media-overlaid:${overlaidOwnerMedia}`);

  const baseUrl = `http://127.0.0.1:${port}`;
  assert.equal(process.env.REVALIDATE_BASE_URL, baseUrl, "The isolated app must revalidate its own public preview.");
  writeFileSync(credentialPath, `${JSON.stringify({ email, password, baseUrl }, null, 2)}\n`, { flag: "wx", mode: 0o600 });
  server = spawn(process.execPath, [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ], {
    cwd: projectRoot,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      PAYLOAD_SECRET: payloadSecret,
      REVALIDATE_SECRET: revalidateSecret,
      PAYLOAD_ROOT: projectRoot,
      NEXT_PUBLIC_SERVER_URL: baseUrl,
      REVALIDATE_BASE_URL: baseUrl,
      NODE_ENV: "production",
      PORT: String(port),
    },
    stdio: ["ignore", "ignore", "ignore"],
  });
  server.once("error", (error) => { serverExit = `spawn-error:${error.code || "unknown"}`; });
  server.once("exit", (code, signal) => { serverExit = code ?? signal ?? "unknown"; });
  console.log("OWNER_BROWSER_E2E_PHASE=next-start-requested");
  await waitForApplication(baseUrl);
  console.log("OWNER_BROWSER_E2E_PHASE=health-ready");

  console.log(`OWNER_BROWSER_E2E_READY=${baseUrl}`);
  console.log(`OWNER_BROWSER_E2E_MEDIA=${mediaReport.referencedFiles} referenced, ${mediaReport.extractedFiles} extracted`);
  console.log(`OWNER_BROWSER_E2E_CREDENTIAL_FILE=${credentialPath}`);
  console.log("Use the disposable CMS login, complete the browser acceptance, log out, then write PASS to the exact result file.");
  console.log(`OWNER_BROWSER_E2E_RESULT_FILE=${resultPath}`);
  await waitForBrowserResult();
  console.log("OWNER_BROWSER_E2E PASS; temporary account and media existed only in the sanitized disposable snapshot.");
} finally {
  await stopServer();
  if (payload) await payload.destroy();
  rmSync(controlDirectory, { recursive: true, force: true });
  if (createdControlRoot) {
    try { rmSync(controlRoot, { recursive: false }); } catch { /* Preserve any unrelated files or sibling sessions. */ }
  }
}
