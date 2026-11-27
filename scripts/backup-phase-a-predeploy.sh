#!/usr/bin/env bash
set -euo pipefail

EXPECTED_HOSTNAME="${EXPECTED_HOSTNAME:-cv8301755.novalocal}"
TARGET_RELEASE_SHA="${TARGET_RELEASE_SHA:?Set TARGET_RELEASE_SHA to the exact release SHA}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/polezno}"
MEDIA_DIR="${MEDIA_DIR:-/var/www/polezno-shared/media}"

if [[ "$(hostname)" != "$EXPECTED_HOSTNAME" ]]; then
  echo "ABORT: production host identity mismatch" >&2
  exit 1
fi
if ! [[ "$TARGET_RELEASE_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "ABORT: TARGET_RELEASE_SHA must be a full SHA" >&2
  exit 1
fi

HEALTH="$(curl -fsS --max-time 10 http://127.0.0.1:3001/api/health)"
PREVIOUS_SHA="$(printf '%s' "$HEALTH" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const h=JSON.parse(s);if(h.project!=="irkportal"||h.status!=="ok"||h.database!=="up"||h.app!=="up")process.exit(1);process.stdout.write(h.commitSha)})')"
if ! [[ "$PREVIOUS_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "ABORT: current production SHA could not be verified" >&2
  exit 1
fi

BASELINE_COUNTS="$(sudo -u postgres psql -d polezno_production -Atc "SELECT json_build_object('users',(SELECT count(*) FROM users),'leads',(SELECT count(*) FROM leads),'excursions',(SELECT count(*) FROM excursions),'media',(SELECT count(*) FROM media))::text")"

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
