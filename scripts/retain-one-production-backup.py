#!/usr/bin/env python3
"""Keep one verified production backup set. Never touch staging or unidentified files."""
import argparse, datetime as dt, hashlib, json, os, re, socket, subprocess, sys
from pathlib import Path
from urllib.request import urlopen

STAMP = re.compile(r"\d{8}T\d{6}Z")
SHA = re.compile(r"[0-9a-f]{40}")
HOST = "cv8301755.novalocal"
DB = "polezno_production"
RELEASE = Path("/var/backups/polezno")
DAILY = Path("/var/backups/polezno-production")
LOCK = Path("/var/lock/irkportal-production-release.lock")

def regular(p):
    return p.is_file() and not p.is_symlink() and p.resolve() == p

def list_dump(p):
    if not regular(p):
        return None
    r = subprocess.run(["pg_restore", "-l", str(p)], capture_output=True, text=True)
    if r.returncode:
        return None
    m = re.search(r"^;\s+dbname:\s*(\S+)\s*$", r.stdout, re.M)
    return m.group(1) if m else None

def group(base, stamp, kind):
    if kind == "release":
        dump = base / f"polezno_{stamp}.dump"
        media = base / f"polezno_media_{stamp}.tar.gz"
        manifest = base / f"phase-a-release-metadata-{stamp}.json"
        return dump, media, [Path(str(dump)+".sha256"), Path(str(media)+".sha256")], manifest
    dump = base / f"db-{stamp}.dump"
    media = base / f"media-{stamp}.tgz"
    return dump, media, [base / f"SHA256SUMS-{stamp}.txt"], None

def hash_file(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def verified(files):
    dump, media, checks, meta = files
    if not all(regular(p) for p in (dump, media, *checks)):
        raise RuntimeError("Retained backup set is incomplete or unsafe")
    expected = {}
    for c in checks:
        for ln in c.read_text().splitlines():
            m = re.fullmatch(r"([0-9a-fA-F]{64}) [ *](.+)", ln)
            if not m:
                raise RuntimeError("Invalid checksum record")
            expected[m.group(2)] = m.group(1).lower()
    for p in (dump, media):
        if expected.get(str(p)) != hash_file(p):
            raise RuntimeError("Retained backup checksum mismatch")
    if list_dump(dump) != DB:
        raise RuntimeError("Retained dump is not the production database")
    subprocess.run(["tar", "-tzf", str(media)], check=True, stdout=subprocess.DEVNULL)
    return sum(p.stat().st_size for p in (dump,media))

def guard(expected_sha=None):
    if socket.gethostname() != HOST or LOCK.exists() or LOCK.is_symlink():
        raise RuntimeError("Host mismatch or active production release lock")
    for p in (RELEASE, DAILY):
        if not p.is_dir() or p.is_symlink() or p.resolve() != p:
            raise RuntimeError("Unsafe backup directory")
    with urlopen("http://127.0.0.1:3001/api/health", timeout=10) as r:
        health = json.load(r)
    if not (health.get("project") == "irkportal" and health.get("status") == "ok" and health.get("app") == "up" and health.get("database") == "up" and SHA.fullmatch(health.get("commitSha", ""))):
        raise RuntimeError("Production health check failed")
    if expected_sha and health["commitSha"] != expected_sha:
        raise RuntimeError("Production SHA differs from expected accepted release")
    return health["commitSha"]

def gather():
    for base,kind,pat in ((RELEASE,"release",r"polezno_(\d{8}T\d{6}Z)\.dump"), (DAILY,"daily",r"db-(\d{8}T\d{6}Z)\.dump")):
        for p in sorted(base.iterdir()):
            m = re.fullmatch(pat,p.name)
            if m:
                yield base,kind,m.group(1)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--release-stamp")
    parser.add_argument("--expected-sha")
    parser.add_argument("--daily", action="store_true")
    parser.add_argument("--execute", action="store_true")
    args = parser.parse_args()
    if args.daily == bool(args.release_stamp):
        raise RuntimeError("Choose exactly one mode")
    if args.release_stamp and (not STAMP.fullmatch(args.release_stamp) or not SHA.fullmatch(args.expected_sha or "")):
        raise RuntimeError("Exact accepted release SHA and backup stamp required")
    if args.daily and (LOCK.exists() or LOCK.is_symlink()):
        print(json.dumps({"status":"retention-deferred","reason":"active production release"}))
        return
    current = guard(args.expected_sha)
    sets = list(gather())
    if args.daily:
        dailies = [x for x in sets if x[1] == "daily"]
        if not dailies:
            raise RuntimeError("No daily production backup")
        keep = max(dailies,key=lambda x:x[2])
        # Do not prune an in-flight release backup created after the daily backup.
        if any(x[1] == "release" and x[2] >= keep[2] for x in sets):
            print(json.dumps({"status":"retention-deferred","reason":"newer release backup exists"}))
            return
    else:
        keep = (RELEASE,"release",args.release_stamp)
    base,kind,stamp = keep
    retained = group(base,stamp,kind)
    if kind == "release":
        meta = retained[3]
        if not regular(meta):
            raise RuntimeError("Release backup metadata missing")
        md = json.loads(meta.read_text())
        if (md.get("server"),md.get("database"),md.get("backupId"),md.get("targetReleaseSha")) != (HOST,DB,stamp,current):
            raise RuntimeError("Retained backup identity mismatch")
    retained_bytes = verified(retained)
    candidates, unidentified = [], []
    for item in sets:
        if item == keep:
            continue
        b,k,s = item
        if s >= stamp:
            raise RuntimeError("A same-age or newer backup exists; refusing cleanup")
        dump,media,checks,meta = group(b,s,k)
        if list_dump(dump) != DB:
            unidentified.append(str(dump))
            continue
        if meta and meta.exists():
            if not regular(meta):
                raise RuntimeError("Unsafe production metadata")
            md = json.loads(meta.read_text())
            if (md.get("server"),md.get("database"),md.get("backupId")) != (HOST,DB,s):
                unidentified.append(str(dump))
                continue
        files = [dump,media,*checks] + ([meta] if meta else [])
        present = [p for p in files if p.exists() or p.is_symlink()]
        if not all(regular(p) and p.parent == b for p in present):
            raise RuntimeError("Unsafe old backup path")
        candidates.extend(present)
    total = sum(p.stat().st_size for p in candidates)
    print(json.dumps({"mode":"execute" if args.execute else "dry-run","keep":list(map(str,keep)),"retainedBytes":retained_bytes,"removeFiles":len(candidates),"reclaimBytes":total,"unidentified":unidentified,"currentSha":current}))
    if not args.execute:
        return
    guard(current)
    # Revalidate the exact allowlisted files before deleting any.
    if not all(regular(p) and p.parent in (RELEASE, DAILY) for p in candidates):
        raise RuntimeError("Backup candidates changed")
    for p in candidates:
        p.unlink()
    print(json.dumps({"status":"retention-pass","kept":stamp,"removedFiles":len(candidates),"reclaimedBytes":total,"unidentified":unidentified}))
if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"Retention stopped: {e}",file=sys.stderr)
        sys.exit(1)
