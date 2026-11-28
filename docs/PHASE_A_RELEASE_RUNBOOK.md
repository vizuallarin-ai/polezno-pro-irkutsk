# Production workflow override

Use [the single-directory runbook](./ops/PRODUCTION_ROLLOUT_RUNBOOK.md). All immutable instructions below are historical and disabled. Build before linking public/media to shared storage: Turbopack rejects external symlinks during bundling.

# Phase A release runbook

This runbook prepares the approved Phase A content for a separately authorized release. Nothing here authorizes a production change.

## Preconditions

- Confirm the exact release commit and a clean checkout.
- Read-only verify that the live process is `polezno-production` on port `3001`. Do not use the legacy `ecosystem.config.cjs` topology without checking it against the live process.
- Record current and previous immutable release paths and prove the previous release can be restored.
- Verify recent PostgreSQL and shared-media backups by restoring the database dump into a disposable database and checking the media archive. Record both backup IDs.
- Ensure the source photo directory contains the nine files listed in [photo-manifest.json](./owner-content/photo-manifest.json); validate SHA-256 before transfer.

## Release sequence

1. Build the immutable release against an isolated database with the release schema and approved test/read-only content, without a media symlink in `public/media`. The app Payload config does not auto-run migrations. Then link `public/media` to `/var/www/polezno-shared/media` after build.
2. Before switching application versions, run the additive migration against the exact database after a verified backup:

   ```bash
   npm run db:migrate:phase-a -- --expected-database "$DB_NAME" --allow-production --backup-id "$DB_BACKUP_ID"
   ```

   This transaction applies the versioned SQL and writes its migration name to Payload's `payload_migrations` ledger. Re-running the same migration is a no-op. The migration is forward-only; application rollback leaves its additive schema in place.

3. Transfer the nine original photographs to a protected staging directory outside release folders. Verify checksums against the manifest. With the new release's `public/media` linked to shared media, dry-run first:

   ```bash
   npm run media:phase-a:dry-run -- --expected-database "$DB_NAME"
   npm run media:phase-a:import -- --expected-database "$DB_NAME" --allow-production --backup-id "$DB_BACKUP_ID"
   ```

   Set `PHASE_A_OWNER_PHOTO_DIR` to the verified staging directory. Stable `ownerMediaId` values prevent duplicates; 101.jpg is the home hero and 055.jpg is the author portrait. Remove the staging copy only after media backups and post-switch URL checks pass.

4. Inspect the exact public content plan, then publish only the approved 9+5 set:

   ```bash
   npm run content:phase-a:dry-run -- --expected-database "$DB_NAME"
   npm run content:phase-a:publish -- --expected-database "$DB_NAME" --allow-production --owner-approved
   ```

   The script checks source approvals, stable IDs, slugs, price structures, request-only B2B terms, and duplicates. It changes only publication status and retains existing matching records.

5. Atomically switch the immutable release; use the verified current runtime restart procedure. Check health at `127.0.0.1:3001`, public map/catalog, home hero and author images, excursion detail, business page, passport noindex, and anonymous draft-preview denial.
6. Submit a low-risk, owner-approved smoke lead only after release authorization. Confirm its excursion slug and source title in the CRM, then archive the smoke lead.

## Rollback

- If health or browser checks fail, switch the current symlink back to the recorded previous immutable release and use the previously verified safe restart procedure; do not invoke the legacy PM2 config.
- The application rollback intentionally keeps Phase A's additive schema and new data. Do not run `down` or drop columns/tables.
- Restore a database backup only if data integrity requires it and only after an owner-approved recovery decision; restore shared media from its matching backup if the persistent media check fails.
- Verify the previous release, database health, shared media URLs, and existing CRM records after rollback.

## Local rehearsal

- `npm run test:phase-a-migration` is restricted to the named `polezno_editor_phase_a_runner` database created from the previous Payload schema and fixture records.
- `npm run seed:phase-a` is restricted to localhost disposable databases. It creates drafts and never publishes.
- Publication and media import have dry-run modes and exact database-name checks; remote write modes require explicit release flags and backup identifiers.
# Superseded for production

Use [the current single-directory production rollout runbook](./ops/PRODUCTION_ROLLOUT_RUNBOOK.md). Historical commands below are retained as phase evidence and must not be used for a production deployment.

\n
## Import resume correction (2026-11-28)
The explicit migration runner now also applies 20261128_090000_phase_a_excursion_formats, committing document and version enum additions before importing automobile/cycling products. Never edit the already-applied migration or use db:push. See [verified diagnosis](./PHASE_A_IMPORT_RESOLUTION.md). Import checks both enums before any content write and preserves existing stable IDs.
