/** Read-only offline daily-pair check. Never lists remote stores, restores, prunes or follows paths from a manifest. */
import { constants, createReadStream } from "node:fs";
import { open, readdir, realpath, lstat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { BACKUP_POLICY, backupAgeSeverity } from "../lib/runtime-lifecycle.mjs";

export async function inspectDailyBackup(directory, now = Date.now()) {
  const report = { stamp: null, freshness: "NOT_CHECKED", ageHours: null, integrity: "NOT_CHECKED", restore: "NOT_TESTED", ok: false };
  try {
    const dir = path.resolve(directory);
    if (await realpath(dir) !== dir || !(await lstat(dir)).isDirectory()) throw Error("unsafe_directory");
    const pattern = /^(?:db-(\d{8}T\d{6}Z)\.dump|media-(\d{8}T\d{6}Z)\.tgz|SHA256SUMS-(\d{8}T\d{6}Z)\.txt)$/;
    const stamps = (await readdir(dir)).map(n => n.match(pattern)).filter(Boolean).map(m => m[1] || m[2] || m[3]).sort();
    const stamp = stamps.at(-1);
    if (!stamp) throw Error("daily_pair_missing");
    report.stamp = stamp;
    const iso = stamp.replace(/^(....)(..)(..)T(..)(..)(..)Z$/, "$1-$2-$3T$4:$5:$6Z");
    const epoch = Date.parse(iso);
    if (!Number.isFinite(epoch) || new Date(epoch).toISOString().replace(".000Z", "Z") !== iso || epoch > now) throw Error("invalid_date");
    const age = (now - epoch) / 3600000;
    report.ageHours = Number(age.toFixed(2));
    report.freshness = backupAgeSeverity(age);
    const names = [`db-${stamp}.dump`, `media-${stamp}.tgz`];
    async function readOwn(name, reader) {
      const file = path.join(dir, name);
      if (!(await lstat(file)).isFile()) throw Error("not_regular");
      const fd = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
      try {
        const st = await fd.stat();
        if (!st.isFile() || !st.size) throw Error("not_regular");
        return await reader(fd, st);
      } finally { await fd.close(); }
    }
    const manifest = await readOwn(`SHA256SUMS-${stamp}.txt`, async (fd, st) => {
      if (st.size > 16384) throw Error("invalid_manifest");
      return fd.readFile("utf8");
    });
    const sums = new Map();
    for (const line of manifest.trimEnd().split(/\r?\n/)) {
      const m = /^([a-f0-9]{64}) [ *](.+)$/i.exec(line);
      const n = m && names.find(n => m[2] === n || m[2] === path.join(dir, n));
      if (!n || sums.has(n)) throw Error("invalid_manifest");
      sums.set(n, m[1].toLowerCase());
    }
    if (sums.size !== 2) throw Error("incomplete_manifest");
    for (const n of names) {
      const hash = await readOwn(n, async fd => {
        const hash = createHash("sha256");
        for await (const chunk of createReadStream(null, { fd: fd.fd, autoClose: false })) hash.update(chunk);
        return hash.digest("hex");
      });
      if (sums.get(n) !== hash) throw Error("checksum_mismatch");
    }
    report.integrity = "CHECKSUMS_MATCH";
    report.ok = report.freshness !== "CRITICAL";
  } catch (e) {
    report.reason = e.code || e.message;
    if (report.stamp) report.integrity = "NOT_VERIFIED";
  }
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , option, dir, ...extra] = process.argv;
  if (option !== "--directory" || !dir || extra.length) {
    console.error("Usage: node scripts/check-daily-backup.mjs --directory /explicit/local/directory");
    process.exitCode = 2;
  } else {
    const result = await inspectDailyBackup(dir);
    console.log(JSON.stringify({ policy: BACKUP_POLICY, ...result }, null, 2));
    process.exitCode = result.ok ? 0 : 1;
  }
}
