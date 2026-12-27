#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/sbin:/usr/bin:/bin
db=irkportal_owner_push_synthetic_20261224
role=owner_push_qa_ab1102
qa=/root/.cache/irkportal-closeout-tools/owner-push-qa-20261224
test ! -e "$qa"
test "$(runuser -u postgres -- psql -X -d postgres -Atc "select count(*) from pg_database where datname='$db'")" = 0
test "$(runuser -u postgres -- psql -X -d postgres -Atc "select count(*) from pg_roles where rolname='$role'")" = 0
pass="$(openssl rand -hex 20)"
printf "CREATE ROLE %s LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '%s';\n" "$role" "$pass" | runuser -u postgres -- psql -X -d postgres -v ON_ERROR_STOP=1 -q
runuser -u postgres -- createdb -O "$role" "$db"
mkdir "$qa"; tar -xf /mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224-push.tar -C "$qa"
ln -s /root/.cache/irkportal-closeout-tools/design-e5-build-547071fd/node_modules "$qa/node_modules"
cd "$qa"
unset RESEND_API_KEY EMAIL_FROM EMAIL_TO REVALIDATE_SECRET REVALIDATE_BASE_URL SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD SMTP_FROM LEAD_NOTIFY_EMAIL OWNER_PUSH_OWNER_ID OWNER_PUSH_ENABLED OWNER_PUSH_DELIVERY_ENABLED OWNER_PUSH_VAPID_PUBLIC_KEY OWNER_PUSH_VAPID_PRIVATE_KEY
export DATABASE_URL="postgresql://$role:$pass@127.0.0.1:5432/$db" PAYLOAD_SECRET="synthetic-owner-push-only-not-production"
npm run typecheck
node --test tests/owner-push.test.mjs tests/external-release-pipeline.test.mjs | tail -10
node --import tsx/esm scripts/test-owner-push-db.mjs
