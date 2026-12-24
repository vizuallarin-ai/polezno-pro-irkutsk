# CRM C1 coordinator foundation - local acceptance

Date: 2026-12-24. Base: aeb93246a834cdd2b07feb3819b97a5b21250cae. Application candidate: 5f2cdaae2d026e9378bbf928ef4426424e5c0dbc; subsequent 7254635549cb3192eccce3e610cb6cfed1111813 only changes test mail-sink import order. Local branch task/crm-c1-coordinator-20261224. No production access, deployment, push, external mail or push messages, or real accounts.

## Scope
- Explicit owner provisioned coordinator role. Native CMS home routes coordinator to CRM queue only. Existing Users management, content publication, private previews, owner notification inbox, editorial registry and direct lead CRUD do not acquire coordinator rights.
- Single-city Irkutsk MVP: unassigned active queue is minimized (no client name/contact/message); coordinator may atomically claim, then view only own assigned details. Owner may assign to active coordinators, see assignment history. User role rechecked at DB gate. Operational action API accepts explicit validated commands, same-origin JSON, bounded no-store queries, current database actor role.
- One existing leads table; additive assignment and append-only activity tables. Row-lock claim, idempotent repeated claim, follow-up and rejected/withdrawn actions, no review request on either. Owner/coord activity scoped to these workflow commands, not a universal journal of native lead edits.
- Migration 14 adds enum value, tables, index, immutable-history trigger; schema markers required by release runner. Down refuses if live coordinator/audit data exists. Both private CRM tables excluded from sanitized release rehearsal data.

## Verified
- Exact application TypeScript / Payload generate:types pass, typecheck-5f2cdaae.log.
- Admin ACL 17/17 and external release 46/46; updated privacy exclusion release rerun 46/46.
- Real current Payload configuration and Next route handlers in isolated schema-only QA database (no source rows; real synthetic login tokens). A fresh public event-interest request -> exactly one CRM record and one owner inbox row. Coordinator queue PII removed before claim. Anonymous, editor, developer denied dedicated route; editor denied direct Leads read. Forged Origin rejected. Two coordinators concurrently claim, exactly one 200 and one 404; повтор claim idempotent. Follow-up correct, owner sees exact assignment and two audit records; SQL mutation to audit rejected. Refusal and withdrawal saved as declined/plans_changed (never closed); positive-control fake Resend sink receives a test review mail, then zero calls on actual refusal/withdrawal. Role revocation denies further access.
- Logs under Artifacts/admin-evolution/C1: migration-046aa839.log (exit 0), acl-046aa839.log, release-static-5f2cdaae.log, handlers-046aa839.log, typecheck-5f2cdaae.log. Fake sink uses synthetic key and intercepts fetch, no real provider delivery.

## Remaining gates
- Combined main candidate merge and exact browser visual/native navigation validation (including 320/390/1440 and logout, account, editor/coord role parity); no production build done here to avoid heavy shared resource overlap.
- This is bounded foundation, not entirety of C1: future public submission idempotency key across retries, broader form/partner scenarios, owner-driven deassignment and queue pagination/sorting, optional explicit event-management delegation; no booking, finance, cross-city tenancy or separate app. No claims about real messaging delivery.

