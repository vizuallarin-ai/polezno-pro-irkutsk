#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/sbin:/usr/bin:/bin
db=irkportal_phase15_rel20261224125200ab1101
role=inbox_qa_ab1101
qa=/root/.cache/irkportal-closeout-tools/owner-inbox-qa-20261224
root=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224
test "$(runuser -u postgres -- psql -X -d "$db" -Atc "select count(*) from users where email like '%-owner-inbox@example.invalid'")" = 3
test "$(runuser -u postgres -- psql -X -d "$db" -Atc "select count(*) from leads")" = 1
test -z "$(ss -H -ltn 'sport = :3174')"
pass="$(openssl rand -hex 20)"
printf "ALTER ROLE %s PASSWORD '%s';\n" "$role" "$pass" | runuser -u postgres -- psql -X -d postgres -v ON_ERROR_STOP=1 -q
cp -a "$root/public/owner-control/." "$qa/public/owner-control/"
cp "$root/lib/external-release-pipeline.mjs" "$qa/lib/"
cd "$qa"
unset RESEND_API_KEY EMAIL_FROM EMAIL_TO REVALIDATE_SECRET REVALIDATE_BASE_URL SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD SMTP_FROM LEAD_NOTIFY_EMAIL NEXT_PUBLIC_YANDEX_METRIKA_ID ALLOW_DEMO_FALLBACK
export DATABASE_URL="postgresql://$role:$pass@127.0.0.1:5432/$db" PAYLOAD_SECRET="synthetic-owner-inbox-only-not-production" NEXT_PUBLIC_SERVER_URL="http://127.0.0.1:3174" PAYLOAD_ROOT="$qa" NEXT_TELEMETRY_DISABLED=1 PHASE15_DB_POOL_MAX=3
exec node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3174
