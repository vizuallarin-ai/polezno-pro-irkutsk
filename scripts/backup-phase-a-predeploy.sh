#!/usr/bin/env bash
set -euo pipefail

EXPECTED_HOSTNAME="${EXPECTED_HOSTNAME:-cv8301755.novalocal}"
TARGET_RELEASE_SHA="${TARGET_RELEASE_SHA:?Set TARGET_RELEASE_SHA to the exact release SHA}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/polezno}"
MEDIA_DIR="${MEDIA_DIR:-/var/www/polezno-shared/media}"
PRODUCTION_ENV_FILE="${PRODUCTION_ENV_FILE:-/var/www/polezno-shared/env/production.env}"

if [[ "$(hostname)" != "$EXPECTED_HOSTNAME" ]]; then
  echo "ABORT: production host identity mismatch" >&2
  exit 1
fi
if ! [[ "$TARGET_RELEASE_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "ABORT: TARGET_RELEASE_SHA must be a full SHA" >&2
  exit 1
fi

# Run as the deployment account without requiring sudo access to the postgres
# OS user. Read the shared URL in-process; never print it or pass it in argv.
if [[ -z "${DATABASE_URL:-}" ]]; then
  if [[ ! -r "$PRODUCTION_ENV_FILE" ]]; then
    echo "ABORT: shared production environment is unavailable for database backup" >&2
    exit 1
  fi
  DATABASE_URL="$(PRODUCTION_ENV_FILE="$PRODUCTION_ENV_FILE" node -e '
    const fs = require("node:fs");
    const file = fs.readFileSync(process.env.PRODUCTION_ENV_FILE, "utf8");
    for (const raw of file.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const at = line.indexOf("=");
      if (at < 1 || line.slice(0, at).trim() !== "DATABASE_URL") continue;
      let value = line.slice(at + 1).trim();
      if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("\x27") && value.endsWith("\x27"))) value = value.slice(1, -1);
      process.stdout.write(value);
      break;
    }
  ')"
  export DATABASE_URL
fi
URL_DB="$(DATABASE_URL="$DATABASE_URL" node -e 'const u=new URL(process.env.DATABASE_URL);process.stdout.write(decodeURIComponent(u.pathname.slice(1)))')"
if [[ "$URL_DB" != "polezno_production" ]]; then
  echo "ABORT: database backup target identity mismatch" >&2
  exit 1
fi
PGPASSFILE="$(mktemp /tmp/irkportal-backup-pgpass.XXXXXX)"
chmod 600 "$PGPASSFILE"
trap 'rm -f "$PGPASSFILE"' EXIT
DATABASE_URL="$DATABASE_URL" PGPASSFILE="$PGPASSFILE" node -e '
  const fs = require("node:fs");
  const url = new URL(process.env.DATABASE_URL);
  const escape = (value) => decodeURIComponent(value).replaceAll("\\", "\\\\").replaceAll(":", "\\:");
  const host = url.hostname;
  const port = url.port || "5432";
  const database = escape(url.pathname.slice(1));
  const user = escape(url.username);
  const password = escape(url.password);
  fs.writeFileSync(process.env.PGPASSFILE, `${host}:${port}:${database}:${user}:${password}\n`, { mode: 0o600 });
'
PGHOST="$(DATABASE_URL="$DATABASE_URL" node -e 'process.stdout.write(new URL(process.env.DATABASE_URL).hostname)')"
PGPORT="$(DATABASE_URL="$DATABASE_URL" node -e 'process.stdout.write(new URL(process.env.DATABASE_URL).port || "5432")')"
PGDATABASE="$URL_DB"
PGUSER="$(DATABASE_URL="$DATABASE_URL" node -e 'process.stdout.write(decodeURIComponent(new URL(process.env.DATABASE_URL).username))')"
PGSSLMODE="$(DATABASE_URL="$DATABASE_URL" node -e 'process.stdout.write(new URL(process.env.DATABASE_URL).searchParams.get("sslmode") || "prefer")')"
export PGHOST PGPORT PGDATABASE PGUSER PGSSLMODE PGPASSFILE

HEALTH="$(curl -fsS --max-time 10 http://127.0.0.1:3001/api/health)"
PREVIOUS_SHA="$(printf '%s' "$HEALTH" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const h=JSON.parse(s);if(h.project!=="irkportal"||h.status!=="ok"||h.database!=="up"||h.app!=="up")process.exit(1);process.stdout.write(h.commitSha)})')"
if ! [[ "$PREVIOUS_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "ABORT: current production SHA could not be verified" >&2
  exit 1
fi

BASELINE_QUERY="SELECT json_build_object('users',(SELECT count(*) FROM users),'leads',(SELECT count(*) FROM leads),'excursions',(SELECT count(*) FROM excursions),'media',(SELECT count(*) FROM media))::text"
BASELINE_COUNTS="$(psql -Atc "$BASELINE_QUERY")"

DB_NAME="polezno_production" BACKUP_DIR="$BACKUP_DIR" RETENTION_DAYS=3650 bash scripts/backup-db.sh

STAMP="$(ls -1t "$BACKUP_DIR"/polezno_*.dump | head -n1 | sed -E 's/^.*polezno_([0-9]{8}T[0-9]{6}Z)\.dump$/\1/')"
if ! [[ "$STAMP" =~ ^[0-9]{8}T[0-9]{6}Z$ ]]; then
  echo "ABORT: could not identify the just-created backup stamp" >&2
  exit 1
fi

MEDIA_DIR="$MEDIA_DIR" OUT_DIR="$BACKUP_DIR" BACKUP_STAMP="$STAMP" MEDIA_RETENTION_DAYS=3650 bash scripts/backup-media.sh

DB_DUMP="$BACKUP_DIR/polezno_${STAMP}.dump"
MEDIA_ARCHIVE="$BACKUP_DIR/polezno_media_${STAMP}.tar.gz"
pg_restore -l "$DB_DUMP" >/dev/null
tar -tzf "$MEDIA_ARCHIVE" >/dev/null
sha256sum -c "$DB_DUMP.sha256"
sha256sum -c "$MEDIA_ARCHIVE.sha256"

META="$BACKUP_DIR/phase-a-release-metadata-${STAMP}.json"
node - "$META" "$STAMP" "$PREVIOUS_SHA" "$TARGET_RELEASE_SHA" "$EXPECTED_HOSTNAME" "$BASELINE_COUNTS" <<'NODE'
const fs = require('node:fs');
const [file, backupId, previousProductionSha, targetReleaseSha, server, baselineCounts] = process.argv.slice(2);
const data = { createdAt: new Date().toISOString(), backupId, server, database: 'polezno_production', previousProductionSha, targetReleaseSha, baselineCounts: JSON.parse(baselineCounts), mediaPath: '/var/www/polezno-shared/media' };
fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
NODE

echo "PHASE_A_BACKUP_PASS id=$STAMP previousSha=$PREVIOUS_SHA targetSha=$TARGET_RELEASE_SHA"
echo "dbBytes=$(stat -c '%s' "$DB_DUMP") mediaBytes=$(stat -c '%s' "$MEDIA_ARCHIVE")"
