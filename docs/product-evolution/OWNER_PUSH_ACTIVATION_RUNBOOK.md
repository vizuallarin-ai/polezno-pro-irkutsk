# Owner PWA native push activation runbook (proposal only)

Single-device pilot intentionally revokes all push devices of the configured owner on any successful CMS logout or native role demotion while enabled, in the native Payload transaction. Other staff and disabled/unconfigured push are unaffected. Multi-device semantics require a separate session/device binding design and approval. Existing owner inbox, subscription/delivery migrations, Push controls, service worker and official
web-push transport are already in release lineage. No second queue. Before activation, publish
the packaging-only fix including scripts/drain-owner-push.mjs via the normal verified artifact.
Never manually copy a script into live. Nothing here authorizes configuration or delivery.

## A. Read-only preflight
- Verify live health exact accepted SHA, artifact manifest, worker and imports present, runtime
  Node 22.23.5 and web-push@4.0.0. Check schema markers and migration ledger as boolean metadata;
  do not read real users/leads/endpoints/subscriptions/keys. Only check flags by boolean status.
- Check command with both gates off/no execute: expected OWNER_PUSH_DELIVERY_DISABLED and no DB
  connection or provider request. Verify stable release path, host and actual service account;
  no deployment lock. No live timer installation during checks.

## B. Zero-network isolated tests
Use sanitized disposable DB ONLY; no production users/leads/private subscription data.
Existing tests: scripts/test-owner-inbox-trigger.sh, scripts/test-owner-inbox-handlers.sh,
scripts/test-owner-push-db.sh, scripts/test-owner-push-handlers.sh,
scripts/test-owner-push-official-crypto.sh, tests/owner-push-sw.test.mjs,
tests/owner-push.test.mjs, tests/owner-inbox-badge.test.ts and new artifact test.
Use injected fake device/provider and explicit disposable DB guards; never run DB scripts on live.
- Submit one synthetic lead via public API -> exactly one owner inbox event and one delivery per
  subscribed owner device; no duplicates or other-role access. Repeat idempotency scenario.
- Two concurrent drainers claim once via SKIP LOCKED; verify retry/backoff 429/5xx/network, bounded
  4 attempts, 404/410 terminal with erased keys/endpoint, role demotion and revoke cancel queue.
- Payload exactly {"kind":"lead-inbox"}. No PII/IDs/text/count/endpoints/raw provider errors in logs.
- Service worker generic notification ignores malicious data, fixed private click destination,
  authenticated count-only fetch; unavailable/zero clears native badge, no private offline cache.
- Validate installed app/Today/Leads/role denial/session revalidation 320/390/768/1440, map unaffected.
  Verify artifact manifest hash and explicit worker inclusion, no unexpected file/secret.
- Verify unit templates locally with systemd-analyze verify and no provider network. Do not enable.

## C. Explicit separate authorization for real config/delivery
After accepted exact production artifact and isolated proof, confirm real device/provider
permission and operational mailto contact. Generate stable VAPID keypair using official library
on authorized host, store persistently in protected secret store, never output values to chat,
source, shell arguments/history, screenshot or public file. Rotation requires device resubscription.
App needs server-only OWNER_PUSH_OWNER_ID set to the one explicitly approved owner account (strict positive decimal PostgreSQL integer, never a list), OWNER_PUSH_ENABLED=true and OWNER_PUSH_VAPID_PUBLIC_KEY, OWNER_PUSH_VAPID_PRIVATE_KEY,
OWNER_PUSH_VAPID_SUBJECT; keep OWNER_PUSH_DELIVERY_ENABLED=false until authorized test.
The same exact OWNER_PUSH_OWNER_ID must be configured for app and worker. GET for any other admin returns disabled; POST is forbidden; owner-scoped DELETE remains available to revoke historical devices. Enrollment locks the owner row, rechecks authenticated session and denies a second active endpoint. Replace a device only after explicit revoke. Server confirmation of exact endpoint is read-only and never automatically enrolls. The existing trigger needs no schema change: new subscriptions can only belong to the approved owner; any historical out-of-scope queue rows are cancelled and never sent by the allowlisted worker. Before activation verify only the intended owner has an active subscription (aggregate metadata, no endpoints), revoke historical other-device subscriptions only under explicit approved plan. Pause/drain worker before changing owner ID or revoking device, because already sent provider messages cannot be recalled. The generic inbox remains available for every authorized owner.
Use a dedicated protected worker environment containing only required DATABASE_URL and push vars.
Use approved existing scoped DB principal, or provision a narrower one only after separate DB
authorization; never superuser unnecessarily. No customer data needed for setup.

## D. Proposed timer/service (not installed; verify actual service principal/path before use)
Systemd oneshot prevents concurrent runs from same unit; existing SKIP LOCKED protects claims.
Pause timer and drain worker before each deployment/rollback. Condition is defense in depth,
not mutual exclusion guarantee. Worker max 20 claims/run, 4 attempts/job, request timeout 10s.
30s schedule is proposal, not a notification-latency guarantee.

```ini
# irkportal-owner-push.service
[Unit]
Description=IrkPortal owner push delivery
ConditionPathExists=!/run/lock/irkportal-production-release.lock

[Service]
Type=oneshot
User=APPROVED_SERVICE_ACCOUNT
WorkingDirectory=/var/www/polezno
EnvironmentFile=/etc/irkportal/owner-push-worker.env
ExecStart=/var/www/polezno-shared/runtime/node-v22.23.5/bin/node /var/www/polezno/scripts/drain-owner-push.mjs --expected-database=polezno_production --allow-production --execute
TimeoutStartSec=240
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
UMask=0077
```

```ini
# irkportal-owner-push.timer
[Unit]
Description=Bounded polling for owner push delivery

[Timer]
OnBootSec=45s
OnUnitInactiveSec=30s
AccuracySec=5s
Persistent=false
Unit=irkportal-owner-push.service

[Install]
WantedBy=timers.target
```

Use root-owned 0600 environment file, systemd injects it, no print; keep timer disabled.
Validate actual service account permissions, DNS/provider egress policy and existing exact DB/host
guards. No public worker endpoint. Don't loosen guards to overcome a failed provider.
Logs only count/state aggregate, not endpoints/keys. On wrong DB, permission failures, unexpected
request/recipient or repeated failures, stop/disable immediately.

## E. Physical phone test and rollout
Owner personally opens exact HTTPS /owner-control/inbox, logs in, installs to Home Screen /
standalone (iOS requirement), explicitly taps Enable notifications and grants OS permission.
No auto-opt-in, no account credential sharing. Android may show dot, not number.
Test on isolated preview + test device provider first, with permission. For production synthetic
record and associated cleanup obtain separate exact approval: after subscription send labeled
synthetic lead, verify OS notification while app closed, generic text, tap opens authenticated
inbox, unread badge increments where supported, acknowledgement/refresh clears.
Verify ordinary CMS logout/device revoke/role demotion (all pilot devices revoked in same transaction; service worker verifies owner and exact subscription server-side before showing any generic notification, fails closed offline). Before re-enabling disabled configuration or changing owner ID, explicitly revoke historical subscriptions under approved scope and require fresh opt-in; after a provider has already displayed a notification it cannot be recalled. Verify and no stale account badge; do not generate
customer request. If denied/unsupported/provider unavailable, inbox remains working.
Do not promise native delivery until physically observed. Schedule worker after physical proof
and explicit approval. Rollback stop/disable timer, wait active run, turn delivery flag off then
subscription flag off through controlled config/restart. Preserve queue/inbox/schema. Resume only
with fresh verified state.
