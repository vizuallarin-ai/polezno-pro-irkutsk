#!/bin/bash
set -euo pipefail
umask 077
export PATH=/opt/node-22.23.5/bin:/usr/sbin:/usr/bin:/bin
sha="${1:-}"
[[ "$sha" =~ ^[a-f0-9]{40}$ ]]
src=irkportal_phase15_rel20261224124100a206ab
db=irkportal_phase15_rel20261224131500ab1103
role=owner_visual_qa_ab1103
port=3176
qa="/root/.cache/irkportal-closeout-tools/owner-visual-${sha:0:8}"
private="/root/.cache/irkportal-closeout-tools/owner-visual-private-${sha:0:8}"
archive=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-control-visual-polish-20261224.tar
test ! -e "$qa"; test ! -e "$private"
test -z "$(ss -H -ltn "sport = :$port")"
test "$(runuser -u postgres -- psql -X -d postgres -Atc "select count(*) from pg_database where datname='$db'")" = 0
test "$(runuser -u postgres -- psql -X -d postgres -Atc "select count(*) from pg_roles where rolname='$role'")" = 0
test "$(runuser -u postgres -- psql -X -d "$src" -Atc "SELECT (SELECT count(*) FROM users),(SELECT count(*) FROM users WHERE email LIKE '%@example.invalid'),(SELECT count(*) FROM leads)")" = "3|3|0"
mkdir -p "$qa" "$private"; tar -xf "$archive" -C "$qa"
# Windows npm pack files obtained from the official registry, verified by npm ci against lock integrity.
for tgz in /mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Temp/owner-push-release-packs-20261224/*.tgz; do npm cache add "$tgz" --offline --no-audit >/dev/null; done
cd "$qa"
npm ci --offline --no-audit --no-fund > "$private/npm-ci.log" 2>&1 || { tail -30 "$private/npm-ci.log"; exit 1; }
node --input-type=module -e 'import * as p from "web-push"; if(typeof p.sendNotification!=="function")process.exit(1); console.log("Exact offline npm ci and web-push import PASS")'
pass="$(openssl rand -hex 20)"; secret="$(openssl rand -hex 32)"
printf "CREATE ROLE %s LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '%s';\n" "$role" "$pass" | runuser -u postgres -- psql -X -d postgres -v ON_ERROR_STOP=1 -q
runuser -u postgres -- createdb -O "$role" "$db"
# Source is verified dedicated synthetic A2 fixture; clone only into the new disposable DB, no production access.
runuser -u postgres -- pg_dump --no-owner --no-acl --no-comments --no-publications --no-subscriptions --exclude-table-data=public.users_sessions --dbname="$src" | PGPASSWORD="$pass" psql -X -h 127.0.0.1 -U "$role" -d "$db" -v ON_ERROR_STOP=1 -q > "$private/schema-copy.log" 2>&1
cp /root/.cache/irkportal-closeout-tools/admin-a2-private-47153ed9/credentials.json "$private/credentials.json"
printf '%s\n' "export DATABASE_URL='postgresql://$role:$pass@127.0.0.1:5432/$db'" "export PAYLOAD_SECRET='$secret'" "export NEXT_PUBLIC_SERVER_URL='http://127.0.0.1:$port'" "export NEXT_PUBLIC_SITE_URL='http://127.0.0.1:$port'" "export PAYLOAD_ROOT='$qa'" "export GIT_COMMIT_SHA='$sha'" "export OWNER_VISUAL_DB='$db'" "export OWNER_VISUAL_PORT='$port'" > "$private/runtime.env"
source "$private/runtime.env"
unset RESEND_API_KEY EMAIL_FROM EMAIL_TO REVALIDATE_SECRET REVALIDATE_BASE_URL SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD SMTP_FROM LEAD_NOTIFY_EMAIL NEXT_PUBLIC_YANDEX_METRIKA_ID ALLOW_DEMO_FALLBACK OWNER_PUSH_ENABLED OWNER_PUSH_DELIVERY_ENABLED OWNER_PUSH_VAPID_PUBLIC_KEY OWNER_PUSH_VAPID_PRIVATE_KEY
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 ALLOW_DEMO_FALLBACK=false NEXT_PRIVATE_BUILD_WORKER_COUNT=1 PHASE15_DB_POOL_MAX=4
node --import tsx/esm scripts/migrate-owner-experience.mjs --rehearsal --expected-database "$db" > "$private/migrate-before.json"
node --import tsx/esm scripts/migrate-owner-experience.mjs --rehearsal --expected-database "$db" --apply > "$private/migrate-applied.json"
node --import tsx/esm scripts/migrate-owner-experience.mjs --rehearsal --expected-database "$db" > "$private/migrate-after.json"
echo "Migration dry-run/apply/idempotent PASS"
npm run typecheck > "$private/typecheck.log" 2>&1 || { tail -40 "$private/typecheck.log"; exit 1; }
node --import tsx/esm --test tests/dashboard-availability.test.ts tests/editorial-shortcuts.test.ts tests/page-field-registry.test.ts tests/owner-inbox-badge.test.ts > "$private/focused-tests.log" 2>&1 || { tail -30 "$private/focused-tests.log"; exit 1; }
echo "Typecheck and focused A1/A2/owner badge PASS"
stamp="$(date -u +%Y-%m-%dT%H:%M:%S.000Z)"
export BUILD_TIMESTAMP="$stamp"
npm run build > "$private/build.log" 2>&1 || { tail -50 "$private/build.log"; exit 1; }
node --input-type=module -e 'import {writeReleaseIdentityFromBuild} from "./scripts/write-release-identity.mjs";writeReleaseIdentityFromBuild({root:process.cwd(),commitSha:process.env.GIT_COMMIT_SHA,buildTimestamp:process.env.BUILD_TIMESTAMP,worktreeDirty:false})'
test -s .next/BUILD_ID
echo "Exact production-like combined build PASS $sha"
exec node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port "$port"
