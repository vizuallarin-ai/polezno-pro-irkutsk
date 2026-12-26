import assert from "node:assert/strict";
export const RELEASE_READ_ONLY_PGOPTIONS = "-c default_transaction_read_only=on";
export const EXPECTED_RELEASE_MIGRATIONS = [
  "20261215_064106_cms_owner_experience",
  "20261215_070445_cms_owner_topic_content",
  "20261216_120000_home_places",
  "20261217_090000_premium_navigation",
  "20261219_200000_passport_stamp_details",
  "20261222_120000_passport_media",
  "20261224_020000_media_editorial_crop",
  "20261224_090000_photo_caption_correction",
  "20261224_100000_article_subtitle",
  "20261224_130000_public_headings",
  "20261224_160000_users_least_privilege",
  "20261224_170000_owner_inbox",
  "20261224_180000_owner_push",
  "20261224_190000_crm_coordinator",
  "20261224_200000_public_lead_idempotency",
  "20261224_210000_fact_evidence",
  "20261225_000100_editor_tasks",
  "20261225_030000_crm_operator_receipts",
  "20261225_120000_passport_gallery_press",
  "20261225_130000_event_subtitle",
  "20261225_135000_press_source_mark_frame",
  "20261225_140000_portal_freshness",
  "20261225_150000_catalog_order_recommendations",
  "20261226_134400_route_point_author_text",
  "20261226_142500_route_place_sources",
  "20261226_154200_route_place_supplemental",
  "20261226_235200_route_card_presentation",
  "20261227_010200_excursion_card_presentation",
];

export function releaseDatabaseName(url) {
  const parsed = new URL(url);
  assert.equal(parsed.search, "", "Release DB URL options are prohibited");
  assert.equal(parsed.hash, "", "Release DB URL fragment is prohibited");
  const database = decodeURIComponent(parsed.pathname.slice(1));
  assert.match(database, /^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u, "Expected isolated release rehearsal database");
  return database;
}

export function assertMigratedReleaseReport(report, database) {
  assert.equal(report?.status, "CMS_OWNER_MIGRATION_DRY_RUN_PASS", "Migration dry-run failed");
  assert.equal(report.target, "isolated-rehearsal", "Wrong migration target");
  assert.equal(report.database, database, "Wrong migration database");
  assert.equal(report.existingTableCountsPreserved, true, "Existing rows not preserved");
  assert.deepEqual(report.migrations, EXPECTED_RELEASE_MIGRATIONS.map(name => ({ name, action: "already-applied" })), "Incomplete migration markers");
  assert.deepEqual(report.appliedLedgerEntries, EXPECTED_RELEASE_MIGRATIONS, "Incomplete migration ledger");
}

export function assertReleaseColumns(expected, actual) {
  assert.ok(expected.size > 0, "Canonical Payload schema is empty");
  const missing = [...expected].filter(column => !actual.has(column));
  assert.equal(missing.length, 0, "Missing canonical Payload columns: " + missing.join(", "));
}
