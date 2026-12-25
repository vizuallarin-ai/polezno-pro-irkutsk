import { createHash } from "node:crypto";

const SHA = /^[0-9a-f]{40}$/u;
const REVIEWED_BASE = "6680fbc0353c1b0f55aa2479a7d765a908b5f965";
const METADATA = "e7bf042a1a39a088d088392a25c80368b3ad1b47";
const STATIC = "c768e59a3d9c66f4e36287d3ea665693884d8ce5";
const REVIEW = "e27f3d8f3fe0bf40dfe86a92c897d520f4402917";
// Fixed independently locally accepted reviewed trees. New patch profiles require separate review.
const PROFILES = Object.freeze({
  "media-metadata": Object.freeze([[REVIEWED_BASE, METADATA]]),
  "media-static": Object.freeze([[REVIEWED_BASE, STATIC], [METADATA, STATIC]]),
  "crm-review": Object.freeze([[REVIEWED_BASE, REVIEW]]),
});
const POLICY_PATH = "lib/hotfix-release-policy.mjs";
const BOOTSTRAP_PATHS = new Set([
  POLICY_PATH,
  "scripts/release-external.mjs",
  "tests/hotfix-release-policy.test.mjs",
  "docs/product-evolution/HOTFIX_RELEASE_POLICY.md",
]);

export function assertHotfixOptions({ hotfix, sha, expectedCurrentSha, importOwnerMedia }) {
  if (hotfix === null || hotfix === undefined) return null;
  if (typeof hotfix !== "string" || !Object.hasOwn(PROFILES, hotfix)) throw new Error("Unknown reviewed hotfix profile; choose media-metadata, media-static or crm-review.");
  if (!SHA.test(sha || "") || !SHA.test(expectedCurrentSha || "") || sha === expectedCurrentSha) {
    throw new Error("Hotfix mode requires distinct exact full --sha and --expected-current-sha.");
  }
  if (importOwnerMedia) throw new Error("Hotfix mode cannot import owner media or combine unrelated data changes.");
  return hotfix;
}

function assertBranch(profile, branch) {
  const prefix = `task/hotfix-release-${profile}-`;
  if (typeof branch !== "string" || !branch.startsWith(prefix)) throw new Error("Hotfix source branch does not match the reviewed profile branch naming contract.");
  const suffix = branch.slice(prefix.length);
  if (!/^\d{8}$/u.test(suffix)) throw new Error("Hotfix branch must use exactly the profile and YYYYMMDD suffix.");
  const iso = `${suffix.slice(0, 4)}-${suffix.slice(4, 6)}-${suffix.slice(6, 8)}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) throw new Error("Hotfix branch date suffix is invalid.");
}

/** NUL-delimited raw diff: exact old/new blob and mode, no rename/copy ambiguity. */
export function parseHotfixRawDiff(raw) {
  if (typeof raw !== "string") throw new Error("Hotfix Git diff is unavailable.");
  if (!raw) return [];
  const fields = raw.split("\0");
  if (fields.pop() !== "" || fields.length % 2 !== 0) throw new Error("Malformed NUL-delimited hotfix Git diff.");
  const records = [];
  const seen = new Set();
  for (let i = 0; i < fields.length; i += 2) {
    const match = fields[i].match(/^:([0-7]{6}) ([0-7]{6}) ([0-9a-f]{40}) ([0-9a-f]{40}) ([AMD])$/u);
    const file = fields[i + 1];
    if (!match || !/^[A-Za-z0-9._/-]+$/u.test(file) || file.startsWith("/") || file.split("/").some(part => !part || part === "." || part === "..") || seen.has(file)) {
      throw new Error("Hotfix diff contains an ambiguous, unsupported or duplicate source path/change.");
    }
    const [, oldMode, newMode, oldBlob, newBlob, status] = match;
    const regular = mode => ["100644", "100755"].includes(mode);
    if (status === "M" ? !regular(oldMode) || !regular(newMode) : status === "A" ? oldMode !== "000000" || !regular(newMode) : !regular(oldMode) || newMode !== "000000") {
      throw new Error("Hotfix diff contains non-regular file modes (links/submodules/type changes are prohibited).");
    }
    seen.add(file);
    records.push({ file, oldMode, newMode, oldBlob, newBlob, status });
  }
  return records.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
}

const canonical = records => JSON.stringify(records);
const rawDiff = (git, from, to) => parseHotfixRawDiff(git(["diff", "--raw", "-z", "--no-abbrev", "--no-renames", from, to, "--"]));

/** git is the existing local-only runner adapter; no remote or mutating Git calls. */
export function assertHotfixSource({ profile, expectedCurrentSha, targetSha, sourceBranch, git }) {
  assertHotfixOptions({ hotfix: profile, sha: targetSha, expectedCurrentSha });
  assertBranch(profile, sourceBranch);
  if (git(["rev-parse", "HEAD"]).trim() !== targetSha || git(["branch", "--show-current"]).trim() !== sourceBranch || git(["status", "--porcelain", "--untracked-files=all"]).trim()) {
    throw new Error("Hotfix source must be the exact clean approved branch/target SHA.");
  }
  for (const sha of [expectedCurrentSha, targetSha]) {
    if (git(["rev-parse", "--verify", `${sha}^{commit}`]).trim() !== sha) throw new Error("Hotfix baseline or target is not an exact local commit.");
  }
  try { git(["merge-base", "--is-ancestor", expectedCurrentSha, targetSha]); }
  catch { throw new Error("Hotfix baseline is not a direct ancestor of the exact candidate; non-fast-forward release refused."); }

  const final = rawDiff(git, expectedCurrentSha, targetSha);
  const product = final.filter(record => !BOOTSTRAP_PATHS.has(record.file));
  const tooling = final.filter(record => BOOTSTRAP_PATHS.has(record.file));
  let reviewed = null;
  for (const [from, to] of PROFILES[profile]) {
    const expected = rawDiff(git, from, to);
    if (expected.length && expected.every(record => !BOOTSTRAP_PATHS.has(record.file)) && canonical(expected) === canonical(product)) {
      reviewed = { from, to, paths: new Set(expected.map(record => record.file)) };
      break;
    }
  }
  if (!reviewed) throw new Error("Hotfix exact product diff differs from the independently reviewed old/new blob and mode specification.");

  const baselineHasPolicy = git(["ls-tree", "--name-only", expectedCurrentSha, "--", POLICY_PATH]).trim() === POLICY_PATH;
  if (baselineHasPolicy && tooling.length) throw new Error("A deployed hotfix policy cannot be edited through a product hotfix profile.");
  if (!baselineHasPolicy && (tooling.length !== BOOTSTRAP_PATHS.size || tooling.some(record => record.file === "scripts/release-external.mjs"
    ? record.status !== "M" || record.oldMode !== record.newMode
    : record.status !== "A" || record.newMode !== "100644"))) {
    throw new Error("An initial hotfix requires exactly the reviewed separate release-policy bootstrap files.");
  }

  const lines = git(["rev-list", "--parents", "--reverse", `${expectedCurrentSha}..${targetSha}`]).trim().split(/\r?\n/u).filter(Boolean);
  if (lines.length < 1 || lines.length > 16) throw new Error("Hotfix commit range must be a small nonempty reviewed linear chain.");
  let parent = expectedCurrentSha;
  let bootstrapCommits = 0;
  for (const [index, line] of lines.entries()) {
    const [commit, previous, ...extraParents] = line.split(/\s+/u);
    if (!SHA.test(commit || "") || previous !== parent || extraParents.length) throw new Error("Hotfix ancestry contains a merge, unrelated parent or non-linear range.");
    const changes = rawDiff(git, parent, commit);
    if (!changes.length || changes.some(record => !reviewed.paths.has(record.file) && !BOOTSTRAP_PATHS.has(record.file))) {
      throw new Error("Hotfix commit contains unrelated or empty changes, even if later reverted.");
    }
    if (changes.some(record => BOOTSTRAP_PATHS.has(record.file))) {
      bootstrapCommits += 1;
      if (baselineHasPolicy || index !== lines.length - 1 || changes.length !== BOOTSTRAP_PATHS.size || changes.some(record => !BOOTSTRAP_PATHS.has(record.file))) {
        throw new Error("Hotfix tooling bootstrap must be one separate final commit containing only the exact approved policy files.");
      }
    }
    parent = commit;
  }
  if (parent !== targetSha || bootstrapCommits !== (baselineHasPolicy ? 0 : 1)) throw new Error("Hotfix linear range or bootstrap policy does not match the exact target.");

  return Object.freeze({
    profile, branch: sourceBranch, baselineSha: expectedCurrentSha, targetSha,
    reviewedFrom: reviewed.from, reviewedTo: reviewed.to,
    productDiffSha256: createHash("sha256").update(canonical(product)).digest("hex"),
  });
}

/** Artifact binding is additive: ordinary manifests remain unchanged; hotfix manifests cannot use ordinary mode. */
export function assertHotfixArtifactPolicy(manifest, policy) {
  if (!policy) {
    if (manifest.hotfix !== undefined) throw new Error("This artifact was built for an explicit hotfix profile; use the same hotfix mode.");
    return;
  }
  const actual = manifest.hotfix;
  const keys = Object.keys(policy);
  if (!actual || typeof actual !== "object" || Object.keys(actual).length !== keys.length || keys.some(key => actual[key] !== policy[key]) || manifest.sourceSnapshot?.productionSha !== policy.baselineSha || manifest.commitSha !== policy.targetSha) {
    throw new Error("Verified hotfix artifact profile, exact source baseline or reviewed diff binding does not match this approved release.");
  }
}

export function assertHotfixHealthIdentity(health) {
  if (!health || health.project !== "irkportal" || health.status !== "ok" || health.database !== "up" || health.app !== "up" || health.identitySource !== "artifact" || health.identityComplete !== true || health.worktreeDirty !== false || typeof health.commitSha !== "string" || !SHA.test(health.commitSha)) {
    throw new Error("Hotfix live identity is unavailable or incomplete; stop before further mutation.");
  }
  return health.commitSha;
}

export function parseHotfixRemoteRef(raw, ref) {
  const lines = String(raw).trim().split(/\r?\n/u).filter(Boolean);
  if (lines.length !== 1) throw new Error("Hotfix remote release branch must resolve to one exact ref.");
  const fields = lines[0].split(/\s+/u);
  if (fields.length !== 2 || !SHA.test(fields[0]) || fields[1] !== ref) throw new Error("Hotfix remote release branch identity is invalid.");
  return fields[0];
}

/** Before a permitted push, remote and live must agree with the explicit baseline. */
export function assertHotfixBaseline(policy, { liveSha, remoteSha }) {
  if (liveSha === policy.targetSha && remoteSha === policy.targetSha) return { status: "already-active", remoteSha };
  if (liveSha !== policy.baselineSha) throw new Error("Hotfix live SHA changed from the explicit expected baseline; refusing release.");
  if (remoteSha !== liveSha) throw new Error("Hotfix remote/live SHA drift; refusing release or automatic recovery.");
  return { status: "fast-forward-ready", remoteSha };
}

/** Controlled only after this run's verified non-force push. Otherwise drift is not recoverable here. */
export function assertHotfixAfterPush(policy, { liveSha, remoteSha }) {
  if (remoteSha !== policy.targetSha) throw new Error("Hotfix remote drift after push; stop before further deployment mutations.");
  if (liveSha === policy.targetSha) return { status: "already-active", remoteSha };
  if (liveSha !== policy.baselineSha) throw new Error("Hotfix live SHA drift after push; stop before further deployment mutations.");
  return { status: "pushed-baseline-live", remoteSha };
}

/** Verify the actual porcelain fast-forward summary; no force/lease or automatic retry on drift. */
export function assertHotfixPushReport(raw, ref, policy, resolveCommit) {
  const records = String(raw).split(/\r?\n/u).map(line => line.split("\t")).filter(parts => parts.length >= 3);
  if (records.length !== 1 || records[0][0] !== " " || records[0][1].split(":").at(-1) !== ref) {
    throw new Error("Hotfix push report is not one successful non-force fast-forward; deployment stopped.");
  }
  const summary = records[0][2].match(/^([0-9a-f]{7,40})\.\.([0-9a-f]{7,40})(?:\s.*)?$/u);
  if (!summary || resolveCommit(summary[1]) !== policy.baselineSha || resolveCommit(summary[2]) !== policy.targetSha) {
    throw new Error("Hotfix push was not from the approved exact baseline to the target; deployment stopped, inspect remote/live.");
  }
}
