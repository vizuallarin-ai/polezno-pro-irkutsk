# Phase A import failure — 2026-11-28

## Root cause

The production document and version format enums lacked `automobile` and `cycling`. The sixth approved product (`excursion.everything-at-once-car`) failed in Payload create → Drizzle insert with PostgreSQL SQLSTATE `22P02`. The first five walking products persisted. This was not an awaiting hook or revalidation request. The former CLI printed a long query/parameter error and only set exitCode; its process remained alive (bounded original-code reproduction exit 124).

## Implemented

- Additive, separately ledgered `20261128_090000_phase_a_excursion_formats`; commit enum DDL before content writes. Existing migration unchanged; rollback retains enum values.
- Import preflight validates document/version enums before writes; logs stable record ID and SQL cause, limits create to 60 seconds and cleanup to 10 seconds, exits explicitly on failure. No SQL parameters or credentials logged.
- Single-directory activation fixes PM2 cwd and symlink checks; guarded recovery and cleanup preserve active staging.

## Verified on Linux-local disposable production clone

Source: checksummed production backup `20261128T012146Z`, 5 excursions, 0 B2B, 9 media, 1 existing admin; media archive readable. No reverse tunnel.

- Original failure reproduced with exact missing product and SQL stack; original CLI exceeded 12 seconds.
- New migration: 4 enum additions; rerun NO-OP; original 52-statement migration remains NO-OP.
- Resume creates only 4 excursions and 5 B2B; preserves 5 existing drafts and all media.
- Publication checks exact approved tariffs/conditions then publishes 14 records.
- Repeat import after publication: created=0, preserved=14.
- Wrong expected database: exit 1 before writes.
- Typecheck, targeted lint, migration contract and deployment syntax/guard tests pass.

## Release boundary

Production writes and deployment authorized by owner. Production at the time of this source commit is still the previous SHA; final live acceptance must be recorded separately. Build DB contains only the restored actual production content plus approved owner pack (no synthetic fixture content). Keep shared env/media and the existing admin unchanged. Do not run immutable deployment, push, merge, or Phase B.