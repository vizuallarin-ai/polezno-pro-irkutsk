# Owner inbox / private PWA foundation

Local implementation only. No production migration, accounts, provider, subscription, push, or external mail.

- Each successful persisted lead INSERT creates exactly one event per existing owner account in the same PostgreSQL transaction. Event identity is (lead_id, owner_id). A rolled-back lead leaves no event. Existing leads are not retroactively announced.
- Stored event contains only internal lead/owner IDs and timestamps; no lead fields or personal data. Restricted to its recipient with owner role. Read/ack are independent of any email/push provider; repeat ack preserves the original read time. Hard deletion cascades. Existing lead normal status controls remain; a decline does not invoke successful-closed review branch or produce a new event.
- This is event idempotency per persisted lead, not submission-level deduplication (C1 remaining). The existing public submission route has no guaranteed client idempotency key. A repeat POST that creates a second Lead will create a second event.
- A separate owner shell has stable manifest ID and scope /owner-control/, a network-only worker (no fetch interception/cache/replay), explicit owner auth and no-store/noindex. The isolated local app meets static scope criteria. No actual browser installation or real-device push tests yet.
- Badge count is derived only from authenticated server inbox unread; private standalone shell only, capability-detection, clears on zero, auth/network failure, unmount/pagehide, accessible text count otherwise. Exact numeric badge OS/browser support varies. Closing the page clears the app badge to avoid retention of private count; background unattended badges require the later real push delivery flow.
- Release sanitized snapshot excludes inbox rows. Migration is additive and uses the existing guard/ledger/prepare flow.
- Future delivery requires owner opt-in, per-device subscription/revocation, provider configuration, generic privacy-preserving payload, retry/outbox, and approved delivery measurement. Coordinator access, follow-up reminders, explicit CRM assignment history, actual cross-device install and external push remain. Do not mark as live.

## Evidence
- PostgreSQL disposable transaction, unique recipient event, per-owner ack, rollback and cascade: OWNER_INBOX_TRIGGER_PASS.
- TypeScript full typecheck passed and Badging API behavior tests 2/2.
- Release pipeline tests 46/46, including excluded private snapshot data.
- Real public lead route handler + Payload JWT authentication, on a dedicated local schema-only database: OWNER_INBOX_HANDLER_E2E_PASS. Successful synthetic event_interest POST = 1 Lead and 1 owner event. Owner GET and repeat ACK; unread 1 to 0; anonymous/editor/developer GET and POST denied 403; response excludes synthetic contact; decline leaves same event.
- Real localhost HTTP and Edge browser PASS: actual REST lead submission, role auth/denies, 390px private shell, no-store, scope manifest and SW registration, mocked setAppBadge(1)/clear after actual acknowledgement, no private cached records or contact leakage. Screenshot Worktrees/owner-notifications-20261224-owner-390.png. Native system badge, actual installation on owner devices and push provider remain unverified.
