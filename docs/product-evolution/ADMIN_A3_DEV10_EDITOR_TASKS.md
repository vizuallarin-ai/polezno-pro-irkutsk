# ADMIN A3 DEV10 — private editorial task queue

## Scope and policy

- Canonical editorial objects stay in Payload. The private queue stores task metadata, a bounded reason and immutable audit, object ref, current due-fact cause, staff IDs, city, saved CMS revision fingerprint and workflow revision. No content shadow store or new publication authority.
- Object allowlist: articles, places, events, routes, excursions, partners, photos, media, guides, makers, products, ar-postcards, passport-pages, business-services. No leads/users or private applications.
- Kinds: create, update, review, fact, photo, right, link, localization. States: todo, in_progress, needs_changes, ready_review, done, cancelled. Due dates are Asia/Irkutsk, manual due end of local day.
- Owner can assign/reassign current owner/editor and review all tasks; editor creates/updates own assignments and submits; developer is read-only; coordinator and anonymous denied in server view/API. Owner-only staff list returns ID, role, sanitized display name (max 80 chars, control characters replaced, fallback role/#ID); no email or other account data. Editor/developer cannot request staff list.
- Native content creation/save and publication are separate existing Payload operations. Submission records canonical saved revision; changed native revision makes completion stale and requires owner return/re-submission. Completion needs owner decision and does not publish or mark a manual fact verified. Due-fact completion requires new independent DEV09 evidence verified for current claim. Obsolete evidence explicitly cancels previous active cause when generation is repeated for new due revision; does not imply completion.
- Manual generation uses deterministic dueFactKey for evidence ID/revision and locks evidence/active cause. No background job, no actual Push, no automated publication. DEV12 future delivery remains separate.

## Guard and privacy

Migration 20261225_000100_editor_tasks is additive 17th guarded migration; new tables editor_tasks and editor_task_audit; generated active cause unique constraint, audit update/delete refusal, empty down allowed, nonempty down refused. Preexisting native data not modified by migration. Exact marker/ledger checked by release guard; canonical Payload schema stays independent of private SQL tables. Sanitized snapshots and fingerprint dumps exclude rows of both queue tables (as well as prior fact evidence/audit); schema and release ledger retained.

## Evidence

Initial exact runtime 1bda41a27b30cdffbbc15ee8327f3e7fea2d6cb6 (merged DEV11 base 8a0a143). Fresh isolated synthetic database irkportal_phase15_rel20261225010000ed1001, localhost port 3197.

- Guard dry/apply/idempotent/verify: PASS, exact 17 entries, existing published synthetic event and prior table counts preserved.
- Nonempty repeated apply: PASS, counts preserved; disabled actual audit trigger was detected by guard and rejected, immediately restored and marker verified. Empty down transaction rollback tested; nonempty down refused.
- Actual pg_dump snapshot arguments on synthetic QA database: PASS, both task tables and both fact tables absent from COPY data, private reason absent; event and migration ledger retained.
- Official isolated build and canonical schema gate 85 tables / 2097 app columns: PASS. Typecheck PASS; 8/8 task/fact contract and 52/52 release/marker unit tests PASS.
- Actual Payload/API DB test verified permissions, foreign origin/body validation, reassignment/role revocation, actual Article draft save and version ID, stale native save rejection, return and resubmit, owner completion without publication, unchanged native Event publication, concurrent idempotent manual/due-fact commands, superseding old evidence, new verified evidence required before completion, immutable audit, no public private reason.
- Browser on initial runtime: full owner/editor workflow, native REST mutation and stale error alert, return/resubmit/done, empty state, private role restrictions, due duplicate prevention, nativeHref, keyboard and hydrated scoped axe (0 issues), geometry 320/390/768/1440 no overflow, evidence images and proof. Root independently inspected 1440/390/320 and requested name display improvement before acceptance.

Evidence location: D:AI_WORKSPACEProjectsPoleznoProIrkutskArtifactsproduct-evolutionEDITOR_TASK_DEV10. Initial artifacts suffixed 1bda41a and private-snapshot-exclusion.log. No production, real request/person/contact or external delivery used.
## Final exact acceptance after owner name UX change

Runtime candidate 9487e44859cddf3e22125bdcefc315a1c2676287, includes docs-only c4c69fb. The only runtime diff from initial accepted candidate is bounded name in owner staff DTO and rendering the name + #ID in owner labels; no schema or migration change. New isolated schema-only synthetic database irkportal_phase15_rel20261225010001ed1002 (ledger only plus explicitly seeded synthetic event; no source content or staff rows copied). Preview localhost:3201/admin/editor-tasks; previous preview 3197 retained.

- Full typecheck PASS; official optimized isolated build and canonical schema/17-step read-only ledger PASS, exact SHA confirmed by browser /api/health. Logs typecheck-9487e44.log and build-9487e44.log.
- Actual Payload/API DB PASS repeated on fresh synthetic fixture; owner display name present; control characters removed and 80-char bound validated; editor/developer staff denied. Entire prior lifecycle, concurrency, immutable audit, stale saved native revisions, reassign/revocation, conditional completion and rollback repeated. db-api-9487e44.log.
- Real browser full scenario PASS, owner selects named staff, all role/lifecycle/empty/stale status and no-publish/due dedup assertions repeated. Scoped hydrated axe zero issues, keyboard PASS, 1440/768/390/320 exact widths with no overflow. Artifacts browser-9487e44/browser-editor-task-proof.json and editor-task-{1440,768,390,320}.png. Updated 390 image manually viewed and name clearly visible.
- Initial 8/8 contract + 52/52 release unit tests remain applicable to unchanged contract/release sources; migration guard/dump proofs remain on initial exact SHA because migration/release source unchanged. Final build rechecked actual ledger 17 and private marker.

Limits: local synthetic acceptance only; no real phone / device delivery, real application, production data, live deployment, outgoing communication or scheduled jobs. Mobile browser is Edge responsive emulation. Native publication remains independent; fact due generation is manually initiated. DEV12 scheduling/notifications and real rollout are not part of DEV10. Evidence-only commit after runtime changes only this document and browser harness test variable correction.