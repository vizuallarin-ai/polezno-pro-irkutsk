#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/sbin:/usr/bin:/bin
src=irkportal_phase15_rel20261224060000dd398c
db=irkportal_phase15_rel20261224125200ab1101
role=inbox_qa_ab1101
test "$(runuser -u postgres -- psql -X -d postgres -Atc "select count(*) from pg_database where datname='$db'")" = 0
test "$(runuser -u postgres -- psql -X -d postgres -Atc "select count(*) from pg_roles where rolname='$role'")" = 0
pass="$(openssl rand -hex 20)"
printf "CREATE ROLE %s LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '%s';\n" "$role" "$pass" | runuser -u postgres -- psql -X -d postgres -v ON_ERROR_STOP=1 -q
runuser -u postgres -- createdb -O "$role" "$db"
runuser -u postgres -- pg_dump --schema-only --no-owner --no-acl --no-comments --dbname="$src" | PGPASSWORD="$pass" psql -X -h 127.0.0.1 -U "$role" -d "$db" -v ON_ERROR_STOP=1 -q
qa=/root/.cache/irkportal-closeout-tools/owner-inbox-qa-20261224
root=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224
cp "$root/scripts/test-owner-inbox-handlers.mjs" "$qa/scripts/"
cp "$root/lib/external-release-pipeline.mjs" "$qa/lib/"
cp "$root/tests/external-release-pipeline.test.mjs" "$qa/tests/"
cd "$qa"
unset RESEND_API_KEY EMAIL_FROM EMAIL_TO REVALIDATE_SECRET REVALIDATE_BASE_URL SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD SMTP_FROM LEAD_NOTIFY_EMAIL NEXT_PUBLIC_YANDEX_METRIKA_ID ALLOW_DEMO_FALLBACK
export DATABASE_URL="postgresql://$role:$pass@127.0.0.1:5432/$db" PAYLOAD_SECRET="synthetic-owner-inbox-only-not-production" NEXT_PUBLIC_SERVER_URL="http://127.0.0.1:3171" PAYLOAD_ROOT="$qa" NODE_ENV=production
node --import tsx/esm --input-type=module -e 'import pg from "pg"; import {drizzle} from "drizzle-orm/node-postgres"; import {up} from "./payload/migrations/20261224_170000_owner_inbox.ts"; const c=new pg.Client({connectionString:process.env.DATABASE_URL}); await c.connect(); try {await up({db:drizzle(c)});} finally {await c.end();}'
node --import tsx/esm scripts/test-owner-inbox-handlers.mjs
node --test tests/external-release-pipeline.test.mjs | tail -10
