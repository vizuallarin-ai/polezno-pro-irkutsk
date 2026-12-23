import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readdir, unlink, rmdir, symlink } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { inspectDailyBackup } from "../scripts/check-daily-backup.mjs";
const now = Date.UTC(2026, 11, 23, 12);
const t = "20261223T060000Z";
async function fixture(fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "irk-daily-qa-"));
  const names = [`db-${t}.dump`, `media-${t}.tgz`];
  const manifest = `SHA256SUMS-${t}.txt`;
  try {
    const sums = [];
    for (const n of names) {
      const data = Buffer.from("synthetic QA " + n);
      await writeFile(path.join(dir, n), data);
      sums.push(createHash("sha256").update(data).digest("hex") + "  " + path.join(dir, n));
    }
    await writeFile(path.join(dir, manifest), sums.join("\n") + "\n");
    await fn(dir, names, manifest, sums);
  } finally { for (const name of await readdir(dir)) await unlink(path.join(dir, name)); await rmdir(dir); }
}
test("daily pair distinguishes matching checksums, freshness and untested restore", () => fixture(async dir => {
  const before = await readdir(dir);
  const x = await inspectDailyBackup(dir, now);
  assert.equal(x.ok, true); assert.equal(x.integrity, "CHECKSUMS_MATCH"); assert.equal(x.restore, "NOT_TESTED"); assert.equal(x.ageHours, 6);
  assert.equal((await inspectDailyBackup(dir, now + 4 * 86400000)).ok, false);
  assert.deepEqual(await readdir(dir), before);
}));
test("new partial daily set cannot hide behind an older pair", () => fixture(async dir => {
  await writeFile(path.join(dir, "media-20261223T110000Z.tgz"), "qa");
  assert.equal((await inspectDailyBackup(dir, now)).ok, false);
}));
test("bad digest, duplicate lines and unrelated paths fail closed", () => fixture(async (dir, ns, man, sums) => {
  await writeFile(path.join(dir, ns[0]), "changed");
  assert.equal((await inspectDailyBackup(dir, now)).reason, "checksum_mismatch");
  for (const bad of [sums[0]+"\n"+sums[0], sums[0]+"\n"+sums[1].replace(path.join(dir, ns[1]), "../unrelated")]) {
    await writeFile(path.join(dir, man), bad);
    assert.equal((await inspectDailyBackup(dir, now)).reason, "invalid_manifest");
  }
}));
test("no link traversal; archive names cannot identify a future backup", () => fixture(async (dir, ns) => {
  await unlink(path.join(dir, ns[0])); await symlink(path.join(dir, ns[1]), path.join(dir, ns[0]));
  assert.equal((await inspectDailyBackup(dir, now)).reason, "not_regular");
  assert.equal((await inspectDailyBackup(dir, now - 86400000)).reason, "invalid_date");
}));
