import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assertHotfixOptions, assertHotfixSource, parseHotfixRawDiff, assertHotfixArtifactPolicy,
  parseHotfixRemoteRef, assertHotfixBaseline, assertHotfixAfterPush, assertHotfixPushReport, assertHotfixHealthIdentity,
} from "../lib/hotfix-release-policy.mjs";

const BASE = "6680fbc0353c1b0f55aa2479a7d765a908b5f965";
const META = "e7bf042a1a39a088d088392a25c80368b3ad1b47";
const STATIC = "c768e59a3d9c66f4e36287d3ea665693884d8ce5";
const REVIEW = "e27f3d8f3fe0bf40dfe86a92c897d520f4402917";
const TARGET = "f".repeat(40), LIVE = "1".repeat(40), OTHER = "2".repeat(40), REVERT = "3".repeat(40);
const branch = "task/hotfix-release-media-static-20261225";
const ref = "refs/heads/task/phase-b1-passport-experience";
const oid = value => value.repeat(40);
const change = (file, oldBlob = oid("a"), newBlob = oid("b"), status = "M", oldMode = "100644", newMode = "100644") => ({ file, oldBlob, newBlob, status, oldMode, newMode });
const add = file => change(file, oid("0"), oid("b"), "A", "000000", "100644");
const raw = changes => changes.map(r => `:${r.oldMode} ${r.newMode} ${r.oldBlob} ${r.newBlob} ${r.status}\0${r.file}\0`).join("");
const metadata = [change("payload/collections/Media.ts")];
const staticOnly = [change("middleware.ts")];
const product = [...metadata, ...staticOnly];
const review = [change("payload/collections/Leads.ts"), change("lib/email.ts")];
const tools = [change("scripts/release-external.mjs"), add("lib/hotfix-release-policy.mjs"), add("tests/hotfix-release-policy.test.mjs"), add("docs/product-evolution/HOTFIX_RELEASE_POLICY.md")];

function fixture(overrides = {}) {
  const defaults = {
    profile: "media-static", expectedCurrentSha: BASE, targetSha: TARGET, sourceBranch: branch,
    head: TARGET, actualBranch: branch, status: "", ancestor: true, baselineHasPolicy: false,
    parents: `${STATIC} ${BASE}\n${TARGET} ${STATIC}\n`,
    diffs: new Map([
      [`${BASE}:${META}`, metadata], [`${BASE}:${STATIC}`, product], [`${META}:${STATIC}`, staticOnly], [`${BASE}:${REVIEW}`, review],
      [`${BASE}:${TARGET}`, [...product, ...tools]], [`${STATIC}:${TARGET}`, tools],
    ]),
  };
  const state = { ...defaults, ...overrides };
  const git = args => {
    if (args[0] === "rev-parse" && args[1] === "HEAD") return `${state.head}\n`;
    if (args[0] === "rev-parse" && args[1] === "--verify") return `${args[2].replace(/\^\{commit\}$/u, "")}\n`;
    if (args[0] === "branch") return `${state.actualBranch}\n`;
    if (args[0] === "status") return state.status;
    if (args[0] === "merge-base") { if (!state.ancestor) throw new Error("not ancestor"); return ""; }
    if (args[0] === "ls-tree") return state.baselineHasPolicy ? "lib/hotfix-release-policy.mjs\n" : "";
    if (args[0] === "rev-list") return state.parents;
    if (args[0] === "diff") {
      assert(args.includes("--no-abbrev")); assert(args.includes("--no-renames")); assert(args.includes("-z"));
      const key = `${args.at(-3)}:${args.at(-2)}`;
      if (!state.diffs.has(key)) throw new Error(`Unavailable reviewed tree ${key}`);
      return raw(state.diffs.get(key));
    }
    throw new Error(`Unexpected Git call (must be local/read-only): ${args.join(" ")}`);
  };
  return { state, input: { profile: state.profile, expectedCurrentSha: state.expectedCurrentSha, targetSha: state.targetSha, sourceBranch: state.sourceBranch, git } };
}
const policy = () => assertHotfixSource(fixture().input);

test("hotfix options require exact distinct baseline and target, explicit reviewed profile, no media import", () => {
  assert.equal(assertHotfixOptions({ hotfix: null }), null);
  assert.equal(assertHotfixOptions({ hotfix: "media-static", sha: TARGET, expectedCurrentSha: BASE }), "media-static");
  for (const input of [
    { hotfix: "arbitrary", sha: TARGET, expectedCurrentSha: BASE }, { hotfix: "__proto__", sha: TARGET, expectedCurrentSha: BASE },
    { hotfix: "media-static", sha: TARGET }, { hotfix: "media-static", sha: "short", expectedCurrentSha: BASE },
    { hotfix: "media-static", sha: TARGET, expectedCurrentSha: TARGET }, { hotfix: "media-static", sha: TARGET, expectedCurrentSha: BASE, importOwnerMedia: true },
  ]) assert.throws(() => assertHotfixOptions(input));
});

test("exact reviewed media-static diff and separate final bootstrap are accepted", () => {
  const p = policy();
  assert.deepEqual({ ...p, productDiffSha256: undefined }, { profile: "media-static", branch, baselineSha: BASE, targetSha: TARGET, reviewedFrom: BASE, reviewedTo: STATIC, productDiffSha256: undefined });
  assert.match(p.productDiffSha256, /^[a-f0-9]{64}$/u);
  assert(Object.isFrozen(p));
});

test("metadata-first base can select only the exact reviewed static delta", () => {
  const f = fixture({ expectedCurrentSha: META, parents: `${STATIC} ${META}\n${TARGET} ${STATIC}\n` });
  f.state.diffs.set(`${META}:${TARGET}`, [...staticOnly, ...tools]);
  assert.equal(assertHotfixSource(f.input).reviewedFrom, META);
});

test("review containment can be reapplied exactly on already-policy-equipped verified live base", () => {
  const name = "task/hotfix-release-crm-review-20261225";
  const f = fixture({ profile: "crm-review", expectedCurrentSha: LIVE, sourceBranch: name, actualBranch: name, baselineHasPolicy: true, parents: `${TARGET} ${LIVE}\n` });
  f.state.diffs.set(`${LIVE}:${TARGET}`, review);
  const p = assertHotfixSource(f.input); assert.equal(p.reviewedTo, REVIEW); assert.equal(p.baselineSha, LIVE);
  f.state.diffs.set(`${LIVE}:${TARGET}`, [...review, change("scripts/release-external.mjs")]);
  assert.throws(() => assertHotfixSource(f.input), /cannot be edited/u);
});

test("ordinary branch, wrong profile branch/date/suffix, wrong HEAD, dirty source and non-ancestor fail closed", () => {
  for (const name of ["task/engineering-ops-closeout-20261201", "task/hotfix-release-crm-review-20261225", "task/hotfix-release-media-static-20260231", `${branch}-extra`]) {
    assert.throws(() => assertHotfixSource(fixture({ sourceBranch: name, actualBranch: name }).input), /branch/u);
  }
  assert.throws(() => assertHotfixSource(fixture({ head: OTHER }).input), /exact clean/u);
  assert.throws(() => assertHotfixSource(fixture({ status: "?? file" }).input), /exact clean/u);
  assert.throws(() => assertHotfixSource(fixture({ ancestor: false }).input), /not a direct ancestor/u);
});

test("reviewed path alone is insufficient: changed new or old blob, mode and unrelated final paths are rejected", () => {
  for (const changes of [
    [change("middleware.ts", oid("a"), oid("c")), ...metadata, ...tools],
    [change("middleware.ts", oid("c"), oid("b")), ...metadata, ...tools],
    [change("middleware.ts", oid("a"), oid("b"), "M", "100644", "100755"), ...metadata, ...tools],
    [...product, ...tools, change("package.json")],
  ]) {
    const f = fixture(); f.state.diffs.set(`${BASE}:${TARGET}`, changes);
    assert.throws(() => assertHotfixSource(f.input), /exact product diff/u);
  }
});

test("a merge or unrelated intermediate commit is denied even if final reviewed diff matches", () => {
  assert.throws(() => assertHotfixSource(fixture({ parents: `${STATIC} ${BASE} ${OTHER}\n${TARGET} ${STATIC}\n` }).input), /merge|linear/u);
  const f = fixture({ parents: `${STATIC} ${BASE}\n${OTHER} ${STATIC}\n${REVERT} ${OTHER}\n${TARGET} ${REVERT}\n` });
  f.state.diffs.set(`${STATIC}:${OTHER}`, [add("unrelated.txt")]);
  f.state.diffs.set(`${OTHER}:${REVERT}`, [change("unrelated.txt", oid("b"), oid("0"), "D", "100644", "000000")]);
  f.state.diffs.set(`${REVERT}:${TARGET}`, tools);
  assert.throws(() => assertHotfixSource(f.input), /unrelated/u);
});

test("policy bootstrap must be one exact separate final commit and cannot drop required files", () => {
  const mixed = fixture({ parents: `${TARGET} ${BASE}\n` });
  assert.throws(() => assertHotfixSource(mixed.input), /separate final commit/u);
  const missing = fixture(); missing.state.diffs.set(`${BASE}:${TARGET}`, [...product, ...tools.slice(0, 3)]);
  assert.throws(() => assertHotfixSource(missing.input), /exactly the reviewed/u);
  const nonLast = fixture({ parents: `${OTHER} ${BASE}\n${TARGET} ${OTHER}\n` });
  nonLast.state.diffs.set(`${BASE}:${OTHER}`, tools); nonLast.state.diffs.set(`${OTHER}:${TARGET}`, product);
  assert.throws(() => assertHotfixSource(nonLast.input), /separate final commit/u);
});

test("raw diff parser rejects ambiguous rename, link/submodule, traversal, duplicate and malformed changes", () => {
  assert.deepEqual(parseHotfixRawDiff(raw(product)).map(r => r.file), ["middleware.ts", "payload/collections/Media.ts"]);
  for (const bad of [raw([change("../escape")]), raw([change("same.ts"), change("same.ts")]), raw([change("link", oid("a"), oid("b"), "M", "100644", "120000")]), raw([change("mod", oid("a"), oid("b"), "M", "100644", "160000")]), raw([change("x")]).replace(" M\0", " R100\0"), raw([change("x")]).slice(0, -1)]) assert.throws(() => parseHotfixRawDiff(bad));
});

test("strict artifact binding rejects missing, wrong profile/base/target/diff or ordinary mode reuse", () => {
  const p = policy(), manifest = { commitSha: TARGET, sourceSnapshot: { productionSha: BASE }, hotfix: { ...p } };
  assert.doesNotThrow(() => assertHotfixArtifactPolicy(manifest, p));
  assert.doesNotThrow(() => assertHotfixArtifactPolicy({ commitSha: TARGET }, null));
  assert.throws(() => assertHotfixArtifactPolicy(manifest, null), /explicit hotfix/u);
  for (const altered of [
    { ...manifest, hotfix: undefined }, { ...manifest, hotfix: { ...p, profile: "crm-review" } }, { ...manifest, hotfix: { ...p, baselineSha: OTHER } },
    { ...manifest, hotfix: { ...p, productDiffSha256: "0".repeat(64) } }, { ...manifest, sourceSnapshot: { productionSha: OTHER } }, { ...manifest, commitSha: OTHER },
  ]) assert.throws(() => assertHotfixArtifactPolicy(altered, p), /binding/u);
});

test("remote ref identity, baseline agreement and the sole exact already-active exception", () => {
  assert.equal(parseHotfixRemoteRef(`${BASE}\t${ref}\n`, ref), BASE);
  for (const invalid of ["", `${BASE}\twrong`, `${BASE}\t${ref}\n${OTHER}\t${ref}`, `bad\t${ref}`]) assert.throws(() => parseHotfixRemoteRef(invalid, ref));
  const p = policy();
  assert.equal(assertHotfixBaseline(p, { liveSha: BASE, remoteSha: BASE }).status, "fast-forward-ready");
  assert.equal(assertHotfixBaseline(p, { liveSha: TARGET, remoteSha: TARGET }).status, "already-active");
  for (const state of [{ liveSha: OTHER, remoteSha: OTHER }, { liveSha: BASE, remoteSha: TARGET }, { liveSha: TARGET, remoteSha: BASE }, { liveSha: BASE, remoteSha: OTHER }]) assert.throws(() => assertHotfixBaseline(p, state));
  assert.equal(assertHotfixAfterPush(p, { liveSha: BASE, remoteSha: TARGET }).status, "pushed-baseline-live");
  assert.equal(assertHotfixAfterPush(p, { liveSha: TARGET, remoteSha: TARGET }).status, "already-active");
  for (const state of [{ liveSha: BASE, remoteSha: OTHER }, { liveSha: OTHER, remoteSha: TARGET }, { liveSha: BASE, remoteSha: BASE }]) assert.throws(() => assertHotfixAfterPush(p, state), /drift/u);
});

test("actual porcelain report must establish exact old-to-new fast-forward; changed advertised tip or extra refs stop deployment", () => {
  const p = policy(), resolve = value => [BASE, TARGET, OTHER].find(sha => sha.startsWith(value));
  const report = `To approved remote\n \t${TARGET}:${ref}\t${BASE.slice(0, 12)}..${TARGET.slice(0, 12)}\nDone\n`;
  assert.doesNotThrow(() => assertHotfixPushReport(report, ref, p, resolve));
  for (const bad of [report.replace(BASE.slice(0, 12), OTHER.slice(0, 12)), report.replace(" \t", "+\t"), report.replace(" \t", "=\t"), report.replace(ref, "refs/heads/other"), report + report, report.replace("..", "...")]) assert.throws(() => assertHotfixPushReport(bad, ref, p, resolve));
});

test("runner uses explicit hotfix policy throughout existing stages without altering ordinary branch restrictions", () => {
  const source = readFileSync(new URL("../scripts/release-external.mjs", import.meta.url), "utf8");
  assert.match(source, /key === "--hotfix"/u);
  assert.match(source, /if \(branch !== "task\/engineering-ops-closeout-20261201"\)/u);
  assert.match(source, /lockAt: hotfixPolicy \? "push" : "deploy-preflight"/u);
  assert.match(source, /assertHotfixArtifactPolicy\(artifact\.manifest, hotfixPolicy\)/u);
  assert.match(source, /assertHotfixPendingDeployment\(hotfixPolicy\)/u);
  const hotfixPush = source.slice(source.indexOf("function pushExactCommit"), source.indexOf('if (branch !== "task/engineering-ops-closeout-20261201") throw'));
  assert.match(hotfixPush, /"push", "--porcelain", "origin"/u);
  assert.doesNotMatch(hotfixPush, /"--force(?:-with-lease)?"/u);
});

test("hotfix live identity must be clean complete artifact identity", () => {
  const health = { project: "irkportal", status: "ok", app: "up", database: "up", identitySource: "artifact", identityComplete: true, worktreeDirty: false, commitSha: BASE };
  assert.equal(assertHotfixHealthIdentity(health), BASE);
  for (const patch of [{ identitySource: "git" }, { identityComplete: false }, { worktreeDirty: true }, { identityComplete: undefined }, { worktreeDirty: undefined }, { identitySource: undefined }, { commitSha: BASE.slice(0, 7) }, { database: "down" }]) {
    assert.throws(() => assertHotfixHealthIdentity({ ...health, ...patch }), /identity/);
  }
});