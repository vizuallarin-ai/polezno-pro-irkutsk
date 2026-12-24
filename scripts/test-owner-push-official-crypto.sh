#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/bin:/bin
dest=/root/.cache/irkportal-closeout-tools/owner-push-official-smoke-20261224
src=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Temp/owner-push-package-smoke-20261224
if test ! -e "$dest"; then mkdir "$dest"; cp -a "$src/node_modules" "$dest/"; fi; test -d "$dest/node_modules/web-push"
cd "$dest"
node --input-type=module -e 'import * as webPush from "web-push"; import { createECDH, randomBytes } from "node:crypto"; import assert from "node:assert/strict"; const vapid=webPush.generateVAPIDKeys(); const c=createECDH("prime256v1"); const sub={endpoint:"https://fcm.googleapis.com/fake-offline",keys:{p256dh:c.generateKeys().toString("base64url"),auth:randomBytes(16).toString("base64url")}}; const out=webPush.generateRequestDetails(sub,"{\"kind\":\"lead-inbox\"}",{vapidDetails:{subject:"mailto:synthetic@example.invalid",...vapid},TTL:300,urgency:"normal",topic:"synthetic-fake-topic"}); assert.equal(new URL(out.endpoint).hostname,"fcm.googleapis.com");assert(Buffer.isBuffer(out.body));assert(!out.body.includes("lead-inbox"));console.log("WEB_PUSH_NODE22_ENCRYPTION_OFFLINE_PASS");'
