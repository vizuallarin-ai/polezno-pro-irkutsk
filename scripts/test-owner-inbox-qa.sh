#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/bin:/bin
qa=/root/.cache/irkportal-closeout-tools/owner-inbox-qa-20261224
src=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224
test ! -e "$qa"; mkdir "$qa"; tar -xf /mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224.tar -C "$qa"
ln -s /root/.cache/irkportal-closeout-tools/design-e5-build-547071fd/node_modules "$qa/node_modules"
cd "$qa"
unset DATABASE_URL
export PAYLOAD_SECRET=dev-only-payload-secret
npm run typecheck
node --import tsx/esm --test tests/owner-inbox-badge.test.ts
node --test tests/external-release-pipeline.test.mjs
