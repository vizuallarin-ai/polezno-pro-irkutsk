# Owner PWA Web Push transport — local acceptance

**Status:** implementation and synthetic gates complete; real delivery deliberately disabled and not released.

## Implementation
- Owner-only push status/opt-in/revoke route; same-origin JSON mutations, private no-store, explicit click permission request inside private standalone app. No subscription without VAPID config and enable flag, no provider access on registration alone.
- Strict HTTPS allowlist: exact FCM, Mozilla, Apple web-push hosts; Windows WNS domain and boundary-checked Microsoft-owned subdomains (https://learn.microsoft.com/en-us/windows/apps/develop/notifications/push-notifications/quickstart-send-push-notification). Never arbitrary URL, non-HTTPS, credentials, port or fragment. Valid subscription auth/P-256 public key lengths. Device secrets erased on revoke or 404/410, owner mismatch rejected, old subscriptions never automatically moved to another user.
- Additive subscriptions/delivery migration. Each new inbox event inserts a row per already subscribed device. Primary keys prevent duplicate queue rows. Worker locks rows with SKIP LOCKED, revalidates owner/device, claims bounded lease, retries temporary failure with bounded backoff (4 attempts), terminalizes exhausted leases, cancels role/device revoke. At-least-once after crashes, not exactly-once provider transport; stable opaque provider topic reduces duplicate notifications after ambiguous outcomes. No customer name, contact, text, ID, or unread count in encrypted payload.
- Official web-push@4.0.0 (lockfile exact). Standard library supplies encryption and VAPID; no custom crypto. Worker command only with explicit enable flags, --execute, exact DB identity, and production host/flag guard. It is not scheduled or started. Retry worker must later be deployed/configured separately.
- SW accepts no payload instructions: generic notification, fixed private inbox click, badge from authenticated count-only endpoint; unauthorized/zero clears. Accessible in-app unread count always remains. No private cache/offline replay. Logout attempts device revoke/unsubscribe and clears badge.
- Private tables excluded from sanitized releases. No production config changed, no production secrets, no real subscription, no actual provider calls.

## Evidence
1. TypeScript PASS; 46 release pipeline tests plus 3 config/SSRF/retry tests PASS (49/49).
2. Actual PostgreSQL fake provider DB PASS: two concurrent drainers, one job/device, retry/backoff, coalescing topic, expired lease exhausted, 410 revocation with erased secrets, demoted owner cancellation; generic-only payload. No provider network.
3. Actual Payload auth handler test PASS on schema-only separate synthetic DB: disabled by default; anonymous/editor/developer denied, cross-origin and invalid provider denied, owner registers/repeats one fake device, second owner denied takeover/revoke, lead creates one job, owner revoke cancels pending row and removes subscription secrets.
4. SW VM tests 2/2: malicious data ignored, fixed click destination, count-only authenticated fetch, badge clear after unavailable/zero, no fetch handler. Node 22 official library import/encryption offline smoke PASS with test-only ephemeral keys in memory; no request sent. Package installed only in temporary test prefix. WSL registry DNS unavailable, but Windows npm registry resolved lock and package.
5. The inbox foundation actual HTTP/Edge browser and mocked badge PASS at earlier clean commit. The push controls have not been tested on actual owner OS/device; no actual installed-app permission or subscription was requested. Actual production delivery and system badge are unverified.

## Before external activation
- Confirm origin/scope and owner device consent. Install built app on approved device, verify actual supported subscription endpoint, browser permission and native badges. Configure VAPID using an approved production operational contact/secret store, not chat or code.
- Confirm deployment migration and release acceptance, set validated config and explicit transport gate, schedule bounded worker (e.g. service timer) under existing ops runbook. Verify one synthetic authorized push to a test device, user-visible generic notification and authenticated click, revoke. Do not send customer communications.
- Confirm device/OS fallback; Android may use dot rather than number, iOS Home Screen requires permission. Native badge timing while app closed requires actual provider test.
- Remaining C1: client submission idempotency, coordinator assignment/scope/history, overdue reminders, complete user/device/session revocation and cross-device reconciliation; ordinary CRM event list remains independent of push.
