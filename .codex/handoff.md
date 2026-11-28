# Phase A deployment handoff — 2026-11-28

## Current work

Owner authorized production release and final single-directory deployment. Do not use immutable releases; preserve active staging, production DB, admin, shared media/env and backups. No push/merge/Phase B.

## Root cause and verification

See [import resolution](../docs/PHASE_A_IMPORT_RESOLUTION.md). Missing PostgreSQL enum values caused the sixth product INSERT to fail (22P02), leaving old CLI alive after reporting its error. Separate additive enum migration and bounded CLI diagnostics implemented. Linux-local clone resume/publication/repeat/guard checks pass.

## Release mechanics

Use [Phase A runbook](../docs/PHASE_A_RELEASE_RUNBOOK.md). Canonical app /var/www/polezno; deploy user; polezno-production; port 3001. Shared /var/www/polezno-shared/media and env/production.env. Build only on isolated production-derived content with no synthetic fixtures. Fresh verified backup immediately before production writes. Clean old production copy only after live acceptance; active staging is separate.

## Evidence boundary

This source commit precedes final live activation. Latest prior live SHA ccdc7c306b63243cbfa74d97f82cf249ec6cca40. Current production partial data: 5 drafts, 9 media, 0 B2B, 1 admin. Fresh backup 20261128T012146Z restored successfully into Linux disposable DB. Final operational report must establish actual deployed SHA/counts/health and cleanup; do not infer deployment from this handoff.