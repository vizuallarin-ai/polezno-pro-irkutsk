#!/usr/bin/env node
import { up as pressSourceMarkFrameUp } from "../payload/migrations/20261225_135000_press_source_mark_frame.ts";
import { up as excursionCardPresentationUp, EXCURSION_CARD_PRESENTATION_MARKERS } from "../payload/migrations/20261227_010200_excursion_card_presentation.ts";
import { up as routeCardPresentationUp, ROUTE_CARD_PRESENTATION_MARKERS } from "../payload/migrations/20261226_235200_route_card_presentation.ts";
import { up as routePlaceSupplementalUp, ROUTE_PLACE_SUPPLEMENTAL_MARKERS } from "../payload/migrations/20261226_154200_route_place_supplemental.ts";
import { up as routePlaceSourcesUp, ROUTE_PLACE_SOURCE_MARKERS } from "../payload/migrations/20261226_142500_route_place_sources.ts";
import { up as routePointAuthorTextUp, ROUTE_POINT_AUTHOR_TEXT_MARKERS } from "../payload/migrations/20261226_134400_route_point_author_text.ts";
import { up as catalogOrderUp, CATALOG_ORDER_MARKERS } from "../payload/migrations/20261225_150000_catalog_order_recommendations.ts";
import { up as portalFreshnessUp, FRESHNESS_MARKERS } from "../payload/migrations/20261225_140000_portal_freshness.ts";
import { up as crmOperatorReceiptsUp } from "../payload/migrations/20261225_030000_crm_operator_receipts.ts";
import { up as passportGalleryPressUp } from "../payload/migrations/20261225_120000_passport_gallery_press.ts";
import { up as eventSubtitleUp } from "../payload/migrations/20261225_130000_event_subtitle.ts";
import { up as editorTasksUp } from "../payload/migrations/20261225_000100_editor_tasks.ts";
import { up as factEvidenceUp } from "../payload/migrations/20261224_210000_fact_evidence.ts";
import {matchesTriggerMarker} from "../lib/migration-schema-markers.mjs";
import { up as publicLeadIdempotencyUp } from "../payload/migrations/20261224_200000_public_lead_idempotency.ts";
import { up as crmCoordinatorUp } from "../payload/migrations/20261224_190000_crm_coordinator.ts";
import { up as ownerPushUp } from "../payload/migrations/20261224_180000_owner_push.ts";
import { up as ownerInboxUp } from "../payload/migrations/20261224_170000_owner_inbox.ts";
import { up as usersLeastPrivilegeUp } from "../payload/migrations/20261224_160000_users_least_privilege.ts";
import { up as publicHeadingsUp, headingMigrationFields } from "../payload/migrations/20261224_130000_public_headings.ts";
import os from "node:os";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";
import { up as cmsOwnerExperienceUp } from "../payload/migrations/20261215_064106_cms_owner_experience.ts";
import { up as cmsOwnerTopicContentUp } from "../payload/migrations/20261215_070445_cms_owner_topic_content.ts";
import { up as homePlacesUp } from "../payload/migrations/20261216_120000_home_places.ts";

import { up as premiumNavigationUp } from "../payload/migrations/20261217_090000_premium_navigation.ts";
import { up as passportStampDetailsUp } from "../payload/migrations/20261219_200000_passport_stamp_details.ts";
import { up as mediaCropUp } from "../payload/migrations/20261224_020000_media_editorial_crop.ts";
import { up as passportMediaUp } from "../payload/migrations/20261222_120000_passport_media.ts";

import { up as articleSubtitleUp } from "../payload/migrations/20261224_100000_article_subtitle.ts";
import { up as photoCaptionCorrectionUp } from "../payload/migrations/20261224_090000_photo_caption_correction.ts";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  if (!process.argv[index].startsWith("--")) continue;
  const value = process.argv[index + 1] && !process.argv[index + 1].startsWith("--")
    ? process.argv[++index]
    : true;
  args.set(process.argv[index - (value === true ? 0 : 1)], value);
}

const MIGRATIONS = [
  {
    name: "20261215_064106_cms_owner_experience",
    up: cmsOwnerExperienceUp,
    tables: [
      "_places_v",
      "_places_v_version_photos",
      "site_settings_rels",
      "_site_settings_v_rels",
      "_navigation_v",
      "_navigation_v_version_main_nav",
    ],
    columns: [
      ["site_settings", "hero_description"],
      ["site_settings", "home_content_scenarios_guest_destination_id"],
      ["site_settings", "home_content_sections_baikal_title"],
      ["navigation_main_nav", "item_id"],
      ["navigation_main_nav", "placement"],
      ["navigation_main_nav", "external_url"],
      ["_site_settings_v", "version_home_content_scenarios_guest_destination_id"],
    ],
  },
  {
    name: "20261215_070445_cms_owner_topic_content",
    up: cmsOwnerTopicContentUp,
    tables: [],
    columns: [
      ["site_settings", "home_content_sections_baikal_body"],
      ["site_settings", "home_content_sections_baikal_photo_id"],
      ["site_settings", "home_content_sections_baikal_visible"],
      ["site_settings", "home_content_sections_club_title"],
      ["site_settings", "home_content_sections_club_photo_id"],
      ["site_settings", "home_content_sections_club_visible"],
      ["_site_settings_v", "version_home_content_sections_baikal_body"],
      ["_site_settings_v", "version_home_content_sections_club_title"],
    ],
  },
  {
    name: "20261216_120000_home_places",
    up: homePlacesUp,
    tables: [],
    columns: [["site_settings_rels", "places_id"], ["_site_settings_v_rels", "places_id"]],
  },
  {
    name: "20261217_090000_premium_navigation",
    up: premiumNavigationUp,
    tables: [],
    columns: [],
    enums: [
      ...["enum_navigation_main_nav_placement", "enum__navigation_v_version_main_nav_placement"]
        .flatMap((type) => ["explore", "opportunities", "keepsakes"].map((label) => [type, label])),
      ["enum_navigation_main_nav_item_id", "contact"],
      ["enum__navigation_v_version_main_nav_item_id", "contact"],
    ],
  },
  {
    name: "20261219_200000_passport_stamp_details",
    up: passportStampDetailsUp,
    tables: [],
    columns: ["stamp_image_id", "stamp_location", "opening_hours", "latitude", "longitude"]
      .flatMap((column) => [["partners", column], ["_partners_v", `version_${column}`]]),
  },
  {
    name: "20261222_120000_passport_media",
    up: passportMediaUp,
    tables: ["passport_pages_media_coverage", "_passport_pages_v_version_media_coverage"],
    columns: [
      ["passport_pages", "media_coverage_enabled"],
      ["_passport_pages_v", "version_media_coverage_enabled"],
      ...["_order","_parent_id","id","outlet","title","description","published_at","type","image_id","url","status"]
        .flatMap((column) => [["passport_pages_media_coverage", column], ["_passport_pages_v_version_media_coverage", column]]),
      ["_passport_pages_v_version_media_coverage", "_uuid"],
    ],
    enums: [
      ...["enum_passport_pages_media_coverage_type","enum__passport_pages_v_version_media_coverage_type"]
        .flatMap((type) => ["article","video"].map((label) => [type,label])),
      ...["enum_passport_pages_media_coverage_status","enum__passport_pages_v_version_media_coverage_status"]
        .flatMap((type) => ["draft","published"].map((label) => [type,label])),
    ],
  },
  {
    name: "20261224_020000_media_editorial_crop",
    up: mediaCropUp,
    tables: [],
    columns: [["media", "editorial_crop"]],
  },
  {
    name: "20261224_090000_photo_caption_correction",
    up: photoCaptionCorrectionUp,
    tables: [],
    columns: [],
  },
  {
    name: "20261224_100000_article_subtitle",
    up: articleSubtitleUp,
    tables: [],
    columns: [["articles", "subtitle"], ["_articles_v", "version_subtitle"]],
  },
  {
    name: "20261224_130000_public_headings",
    up: publicHeadingsUp,
    tables: ["public_headings", "_public_headings_v"],
    columns: headingMigrationFields.flatMap(name => [["public_headings", name], ["_public_headings_v", "version_" + name]]),
  },
  {
    name: "20261224_160000_users_least_privilege",
    up: usersLeastPrivilegeUp,
    tables: [],
    columns: [],
    defaults: [["users", "role", "'editor'::enum_users_role"]],
  },
  {
    name: "20261224_170000_owner_inbox",
    up: ownerInboxUp,
    tables: ["owner_lead_inbox"],
    columns: [["owner_lead_inbox", "lead_id"], ["owner_lead_inbox", "owner_id"], ["owner_lead_inbox", "created_at"], ["owner_lead_inbox", "read_at"]],
    triggers: [["leads", "owner_inbox_on_lead_insert"]],
  },
  {
    name: "20261224_180000_owner_push",
    up: ownerPushUp,
    tables: ["owner_push_subscriptions","owner_push_deliveries"],
    columns: [["owner_push_subscriptions","endpoint"],["owner_push_subscriptions","revoked_at"],["owner_push_deliveries","state"],["owner_push_deliveries","lease_token"],["owner_push_deliveries","attempts"]],
    triggers: [["owner_lead_inbox","owner_push_on_inbox_insert"]],
  },
  {
    name: "20261224_190000_crm_coordinator",
    up: crmCoordinatorUp,
    tables: ["crm_lead_assignments","crm_lead_activity"],
    columns: [["crm_lead_assignments","coordinator_id"],["crm_lead_activity","actor_id"],["crm_lead_activity","kind"],["crm_lead_activity","next_contact_at"]],
    enums: [["enum_users_role","coordinator"]],
    triggers: [["crm_lead_activity","crm_activity_no_update_delete","BEFORE",["UPDATE","DELETE"]]],
  },
  {
    name: "20261224_200000_public_lead_idempotency",
    up: publicLeadIdempotencyUp,
    tables: ["public_lead_intake"],
    columns: [["leads","public_submission_key"],["leads","public_submission_fingerprint"],["public_lead_intake","submission_key"],["public_lead_intake","fingerprint"],["public_lead_intake","lead_id"]],
    triggers: [["leads","public_lead_intake_on_insert"],["leads","public_lead_intake_immutable_fields","BEFORE",["UPDATE"]]],
    constraints: [["public_lead_intake","public_lead_intake_pkey","p","PRIMARY KEY (submission_key)"],["leads","leads_public_submission_pair","c"]],
  },
  {
    name: "20261224_210000_fact_evidence",
    up: factEvidenceUp,
    tables: ["fact_evidence","fact_evidence_audit"],
    columns: [
      ...["id","city_id","target_type","target_id","field_key","claim_hash","target_deleted","state","source_kind","source_url","source_note","checked_date","next_review_date","checked_by","comment","revision","updated_by","created_at","updated_at"].map(c=>["fact_evidence",c]),
      ...["id","evidence_id","revision","actor_id","action","previous_value","current_value","created_at"].map(c=>["fact_evidence_audit",c]),
    ],
    triggers: [
      ...["events","places","partners","routes","excursions","articles"].map(t=>[t,"fact_evidence_invalidate","AFTER",["UPDATE","DELETE"]]),
      ["fact_evidence_audit","fact_evidence_audit_no_update_delete","BEFORE",["UPDATE","DELETE"]],
    ],
    functions: ["public.fact_evidence_claim(jsonb,text,text)","public.fact_evidence_claim_hash(jsonb)","public.fact_evidence_invalidate()","public.fact_evidence_audit_immutable()"],
    constraints: [
      ["fact_evidence","fact_evidence_scope","u","UNIQUE (city_id, target_type, target_id, field_key)"],
      ...["fact_evidence_city","fact_evidence_target_field","fact_evidence_claim_missing","fact_evidence_state","fact_evidence_source","fact_evidence_url","fact_evidence_notes","fact_evidence_dates","fact_evidence_verified","fact_evidence_disputed"].map(c=>["fact_evidence",c,"c"]),
      ["fact_evidence_audit","fact_evidence_audit_revision","u","UNIQUE (evidence_id, revision)"],
      ["fact_evidence_audit","fact_evidence_audit_actor","c"],
      ["fact_evidence_audit","fact_evidence_audit_evidence_id_fkey","f"],
    ],
  },
  {
    name: "20261225_000100_editor_tasks",
    up: editorTasksUp,
    tables: ["editor_tasks","editor_task_audit"],
    columns: [
      ...["id","city_id","target_type","target_id","task_kind","reason","reason_key","fact_evidence_id","fact_revision","dedup_key","assigned_to","priority","due_at","state","review_native_token","review_native_at","review_version_id","submitted_by","revision","created_by","updated_by","created_at","updated_at","active_key"].map(c=>["editor_tasks",c]),
      ...["id","task_id","revision","actor_id","action","note","previous_value","current_value","created_at"].map(c=>["editor_task_audit",c]),
    ],
    triggers: [["editor_task_audit","editor_task_audit_no_update_delete","BEFORE",["UPDATE","DELETE"]]],
    functions: ["public.editor_task_audit_immutable()"],
    constraints: [
      ["editor_tasks","editor_tasks_active_unique","u","UNIQUE (city_id, active_key)"],
      ["editor_tasks","editor_tasks_dedup","u","UNIQUE (city_id, dedup_key)"],
      ...["editor_tasks_city","editor_tasks_target","editor_tasks_kind","editor_tasks_state","editor_tasks_priority","editor_tasks_reason","editor_tasks_fact","editor_tasks_saved_review","editor_tasks_review_state"].map(c=>["editor_tasks",c,"c"]),
      ["editor_tasks","editor_tasks_fact_evidence_id_fkey","f"],
      ["editor_task_audit","editor_task_audit_revision","u","UNIQUE (task_id, revision)"],
      ["editor_task_audit","editor_task_audit_action","c"],
      ["editor_task_audit","editor_task_audit_note","c"],
      ["editor_task_audit","editor_task_audit_task_id_fkey","f"],
    ],
  },
  {
    name: "20261225_030000_crm_operator_receipts",
    up: crmOperatorReceiptsUp,
    tables: [],
    // Existing table and immutable trigger are verified by the original C1 marker.
    // Only new markers participate here, so an unmigrated legacy ledger stays eligible.
    columns: ["command_key_hash","command_fingerprint","effect","previous_status","current_status","previous_coordinator_id","previous_next_contact_at","previous_last_contact_at","current_last_contact_at","occurred_at","contact_channel","contact_outcome"].map(c=>["crm_lead_activity",c]),
    constraints: [
      ["crm_lead_activity","crm_lead_activity_command_unique","u","UNIQUE (actor_id, command_key_hash)"],
      ["crm_lead_activity","crm_lead_activity_command_protocol","c"],
      ["crm_lead_activity","crm_lead_activity_contact_evidence","c"],
      ["crm_lead_activity","crm_lead_activity_noop_consistency","c"],
    ],
  },
  {
    name: "20261225_120000_passport_gallery_press",
    up: passportGalleryPressUp,
    tables:["passport_pages_gallery","_passport_pages_v_version_gallery"],
    columns:[
      ...["_order","_parent_id","id","image_id","caption","fit","x","y","zoom"].flatMap(c=>[["passport_pages_gallery",c],["_passport_pages_v_version_gallery",c]]),
      ["_passport_pages_v_version_gallery","_uuid"],
      ...["topic","source_mark_id"].flatMap(c=>[["passport_pages_media_coverage",c],["_passport_pages_v_version_media_coverage",c]]),
    ],
    enums:[
      ...["enum_passport_pages_gallery_fit","enum__passport_pages_v_version_gallery_fit"].flatMap(t=>["contain","cover"].map(v=>[t,v])),
      ...["enum_passport_pages_media_coverage_topic","enum__passport_pages_v_version_media_coverage_topic"].flatMap(t=>["passport","project","excursions","events","other"].map(v=>[t,v])),
      ["enum_navigation_main_nav_item_id","press"],["enum__navigation_v_version_main_nav_item_id","press"],
    ],
    constraints:[
      ["passport_pages_gallery","passport_pages_gallery__parent_id_fkey","f"],
      ["passport_pages_gallery","passport_pages_gallery_image_id_fkey","f"],
      ["_passport_pages_v_version_gallery","_passport_pages_v_version_gallery__parent_id_fkey","f"],
      ["_passport_pages_v_version_gallery","_passport_pages_v_version_gallery_image_id_fkey","f"],
      ["passport_pages_media_coverage","passport_pages_media_coverage_source_mark_id_fkey","f"],
      ["_passport_pages_v_version_media_coverage","_passport_pages_v_version_media_coverage_source_mark_id_fkey","f"],
    ],
  },

  {
    name: "20261225_130000_event_subtitle",
    up: eventSubtitleUp,
    tables: [],
    columns: [["events","subtitle"],["events","show_full_description"]],
  },
  {
    name: "20261225_135000_press_source_mark_frame",
    up: pressSourceMarkFrameUp,
    tables: [],
    columns:[["passport_pages_media_coverage","source_mark_frame"],["_passport_pages_v_version_media_coverage","source_mark_frame"]],
  },
  {
    name: "20261225_140000_portal_freshness",
    up: portalFreshnessUp,
    ...FRESHNESS_MARKERS,
  },
  {
    name: "20261225_150000_catalog_order_recommendations",
    up: catalogOrderUp,
    ...CATALOG_ORDER_MARKERS,
  },
  {
    name: "20261226_134400_route_point_author_text",
    up: routePointAuthorTextUp,
    ...ROUTE_POINT_AUTHOR_TEXT_MARKERS,
  },
  {
    name: "20261226_142500_route_place_sources",
    up: routePlaceSourcesUp,
    ...ROUTE_PLACE_SOURCE_MARKERS,
  },
  {
    name: "20261226_154200_route_place_supplemental",
    up: routePlaceSupplementalUp,
    ...ROUTE_PLACE_SUPPLEMENTAL_MARKERS,
  },
  { name: "20261226_235200_route_card_presentation", up: routeCardPresentationUp, ...ROUTE_CARD_PRESENTATION_MARKERS },
  { name: "20261227_010200_excursion_card_presentation", up: excursionCardPresentationUp, ...EXCURSION_CARD_PRESENTATION_MARKERS },
];

function dropProductionProcessPrivileges() {
  if (process.getuid?.() !== 0) return;
  const readIdList = (args) => execFileSync("id", args, { encoding: "utf8" }).trim()
    .split(/\s+/u)
    .map(Number);
  const [uid] = readIdList(["-u", "deploy"]);
  const [gid] = readIdList(["-g", "deploy"]);
  const groups = readIdList(["-G", "deploy"]);
  if (!Number.isSafeInteger(uid) || !Number.isSafeInteger(gid) || groups.length === 0 ||
      groups.some((group) => !Number.isSafeInteger(group))) {
    throw new Error("Unable to resolve the unprivileged deploy runtime identity.");
  }
  process.setgroups(groups);
  process.setgid(gid);
  process.setuid(uid);
  if (process.getuid?.() !== uid) throw new Error("Production migration did not drop root privileges.");
}

function safeErrorMessage(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/(postgres(?:ql)?:\/\/)[^\s@]+@/giu, "$1[redacted]@");
}

function readTarget() {
  const connectionString = process.env.DATABASE_URL || "";
  const expectedDatabase = String(args.get("--expected-database") || "");
  if (!connectionString || !expectedDatabase) {
    throw new Error("DATABASE_URL and --expected-database are required.");
  }

  const parsed = new URL(connectionString);
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//u, ""));
  if (databaseName !== expectedDatabase) {
    throw new Error("Connected database name differs from --expected-database.");
  }

  const rehearsal = args.has("--rehearsal") &&
    ["127.0.0.1", "localhost", "::1", "[::1]"].includes(parsed.hostname) &&
    /^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/u.test(databaseName);
  const production = args.has("--allow-production") && databaseName === "polezno_production";
  if (!rehearsal && !production) {
    throw new Error("Refusing database target; use the isolated release rehearsal DB or production guard flags.");
  }

  if (production) {
    if (process.env.NODE_ENV !== "production" || os.hostname() !== "cv8301755.novalocal") {
      throw new Error("Production migration hostname/runtime guard failed.");
    }
    if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(parsed.hostname)) {
      throw new Error("Production migration requires the PostgreSQL service on this host.");
    }
    assertProductionTarget({
      root: process.cwd(),
      expectedDatabase,
      expectedHostname: String(args.get("--expected-hostname") || ""),
      expectedSha: String(args.get("--expected-sha") || ""),
      backupId: String(args.get("--backup-id") || ""),
      databaseName,
    });
    dropProductionProcessPrivileges();
  }

  return { connectionString, databaseName, rehearsal, production };
}

async function readSchemaMarkers(client, migration) {
  const tables = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name = ANY($1::text[])",
    [migration.tables],
  );
  const columns = await client.query(
    "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND (table_name, column_name) IN (SELECT * FROM unnest($1::text[], $2::text[]))",
    [migration.columns.map(([table]) => table), migration.columns.map(([, column]) => column)],
  );
  const presentTables = new Set(tables.rows.map((row) => row.table_name));
  const presentColumns = new Set(columns.rows.map((row) => `${row.table_name}.${row.column_name}`));
  const enumMarkers = migration.enums ?? [];
  const enums = enumMarkers.length ? await client.query(
    `SELECT t.typname, e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public'
      AND (t.typname::text, e.enumlabel::text) IN (SELECT * FROM unnest($1::text[], $2::text[]))`,
    [enumMarkers.map(([type]) => type), enumMarkers.map(([, label]) => label)],
  ) : { rows: [] };
  const presentEnums = new Set(enums.rows.map((row) => `${row.typname}.${row.enumlabel}`));
  const defaultMarkers = migration.defaults ?? [];
  const defaults = defaultMarkers.length ? await client.query(
    "SELECT table_name, column_name, column_default FROM information_schema.columns WHERE table_schema = 'public' AND (table_name, column_name) IN (SELECT * FROM unnest($1::text[], $2::text[]))",
    [defaultMarkers.map(([table]) => table), defaultMarkers.map(([, column]) => column)],
  ) : { rows: [] };
  const presentDefaults = new Map(defaults.rows.map((row) => [`${row.table_name}.${row.column_name}`, row.column_default]));
  const triggerMarkers = migration.triggers ?? [];
  const triggers = triggerMarkers.length ? await client.query(
    "SELECT c.relname AS table_name,t.tgname AS trigger_name,t.tgtype,t.tgenabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal",
  ) : { rows: [] };

  const constraintMarkers=migration.constraints ?? [];
  const constraints=constraintMarkers.length?await client.query(
    "SELECT c.relname AS table_name,p.conname,p.contype,pg_get_constraintdef(p.oid) AS definition FROM pg_constraint p JOIN pg_class c ON c.oid=p.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND p.convalidated"
  ):{rows:[]};
  const functionMarkers=migration.functions ?? [];
  const functions=functionMarkers.length?await client.query(
    "SELECT signature,to_regprocedure(signature) IS NOT NULL AS present FROM unnest($1::text[]) AS signature",
    [functionMarkers],
  ):{rows:[]};
  const markers = [
    ...functionMarkers.map(signature=>({name:signature,present:functions.rows.some(row=>row.signature===signature&&row.present===true)})),
    ...triggerMarkers.map(marker => ({
      name: marker[0] + "." + marker[1], present: triggers.rows.some(row=>matchesTriggerMarker(row,marker))
    })),
    ...constraintMarkers.map(([table,name,type,definition])=>({name:table+"."+name,present:constraints.rows.some(row=>row.table_name===table&&row.conname===name&&row.contype===type&&(!definition||row.definition===definition))})),
    ...defaultMarkers.map(([table, column, expected]) => ({ name: `${table}.${column} default`, present: presentDefaults.get(`${table}.${column}`) === expected })),
    ...enumMarkers.map(([type, label]) => ({ name: `${type}.${label}`, present: presentEnums.has(`${type}.${label}`) })),
    ...migration.tables.map((table) => ({ name: table, present: presentTables.has(table) })),
    ...migration.columns.map(([table, column]) => ({ name: `${table}.${column}`, present: presentColumns.has(`${table}.${column}`) })),
  ];
  return {
    complete: markers.every((marker) => marker.present),
    any: markers.some((marker) => marker.present),
    missing: markers.filter((marker) => !marker.present).map((marker) => marker.name),
  };
}

async function readTableCounts(client) {
  const tableResult = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> 'payload_migrations' ORDER BY table_name",
  );
  const counts = {};
  for (const { table_name: table } of tableResult.rows) {
    if (!/^[a-z0-9_]+$/u.test(table)) throw new Error("Unexpected public table identifier in database.");
    const result = await client.query(`SELECT count(*)::text AS count FROM public."${table}"`);
    counts[table] = result.rows[0].count;
  }
  return counts;
}

function assertExistingRowsUnchanged(before, after, addedHomePlaces) {
  for (const [table, count] of Object.entries(before)) {
    const expected = BigInt(count) + (table === "site_settings_rels" ? BigInt(addedHomePlaces) : 0n);
    if (BigInt(after[table]) !== expected) {
      throw new Error(`Migration changed row count for existing table ${table}.`);
    }
  }
}

async function migrationLedger(client, name) {
  const result = await client.query("SELECT 1 FROM public.payload_migrations WHERE name = $1 LIMIT 1", [name]);
  return result.rowCount > 0;
}

async function run() {
  const target = readTarget();
  const apply = args.has("--apply");
  const client = new pg.Client({ connectionString: target.connectionString, connectionTimeoutMillis: 8000 });
  await client.connect();

  try {
    const identity = await client.query("SELECT current_database() AS database");
    if (identity.rows[0]?.database !== target.databaseName) {
      throw new Error("PostgreSQL connection identity differs from the requested database.");
    }

    const beforeCounts = await readTableCounts(client);
    const plan = [];
    let addedHomePlaces = 0;
    let addedPassportMedia = 0;

    for (const migration of MIGRATIONS) {
      if (!apply) {
        const applied = await migrationLedger(client, migration.name);
        const schema = await readSchemaMarkers(client, migration);
        if (applied && !schema.complete) {
          throw new Error(`Migration ledger says ${migration.name} is applied, but its schema is incomplete.`);
        }
        if (!applied && schema.any) {
          throw new Error(`Schema markers exist without the ${migration.name} ledger entry; refusing to infer state.`);
        }
        plan.push({ name: migration.name, action: applied ? "already-applied" : "apply" });
        continue;
      }

      await client.query("BEGIN");
      try {
        await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [migration.name]);
        const applied = await migrationLedger(client, migration.name);
        const schema = await readSchemaMarkers(client, migration);
        if (applied) {
          if (!schema.complete) throw new Error(`Migration ledger says ${migration.name} is applied, but its schema is incomplete.`);
          await client.query("COMMIT");
          plan.push({ name: migration.name, action: "already-applied" });
          continue;
        }
        if (schema.any) {
          throw new Error(`Schema markers exist without the ${migration.name} ledger entry; refusing partial migration.`);
        }

        let oldRelations;
        if (migration.name === "20261216_120000_home_places") {
          const previous = await client.query(`SELECT COALESCE(max(id), 0)::int AS max_id,
            md5(COALESCE(string_agg((to_jsonb(r) - 'places_id')::text, E'\\n' ORDER BY id), '')) AS digest
            FROM public.site_settings_rels r`);
          oldRelations = previous.rows[0];
          const expected = await client.query(`SELECT count(*)::int AS count FROM public.site_settings s
            CROSS JOIN (SELECT DISTINCT place.id FROM public.places place
              JOIN public.passport_pages_rels rel ON rel.places_id = place.id AND rel.path = 'places'
              JOIN public.passport_pages page ON page.id = rel.parent_id AND page.status = 'published') approved
            WHERE NOT EXISTS (SELECT 1 FROM public.site_settings_rels existing
              WHERE existing.parent_id = s.id AND existing.path = 'homeContent.sections.places')`);
          addedHomePlaces = expected.rows[0].count;
        }
        await migration.up({ db: drizzle(client) });
        if (oldRelations) {
          const preserved = await client.query(`SELECT md5(COALESCE(string_agg((to_jsonb(r) - 'places_id')::text, E'\\n' ORDER BY id), '')) AS digest
            FROM public.site_settings_rels r WHERE id <= $1`, [oldRelations.max_id]);
          if (preserved.rows[0].digest !== oldRelations.digest) throw new Error("Existing site settings relationships changed during Places initialization.");
          const inserted = await client.query(`SELECT count(*)::int AS count FROM public.site_settings_rels r
            WHERE r.id > $1 AND r.path = 'homeContent.sections.places'
              AND EXISTS (SELECT 1 FROM public.passport_pages_rels rel
                JOIN public.passport_pages page ON page.id = rel.parent_id AND page.status = 'published'
                WHERE rel.path = 'places' AND rel.places_id = r.places_id)`, [oldRelations.max_id]);
          if (inserted.rows[0].count !== addedHomePlaces) throw new Error("Places initialization differs from the published passport selection.");
        }
        if (migration.name === "20261222_120000_passport_media") {
          const projects = await client.query("SELECT count(*)::int AS count FROM public.passport_pages WHERE key='project'");
          if (projects.rows[0].count !== 1) throw new Error("Passport media initialization requires exactly one existing project page.");
          const seeded = await client.query(`SELECT count(*)::int AS total,
            count(*) FILTER (WHERE p.key='project' AND m.id='passport-media-ircity' AND m._order=1 AND m.status='published' AND m.type='article' AND m.url='https://ircity.ru/text/gorod/2026/12/21/76846604/')::int AS ircity,
            count(*) FILTER (WHERE p.key='project' AND m.id='passport-media-yandex' AND m._order=2 AND m.status='published' AND m.type='article' AND m.url='https://travel.yandex.ru/journal/pasport-puteshestvennika-poyavilsya-v-irkutske-marshruty-ot-mestnyh-gidov-i-unikalnye-shtampy/')::int AS yandex,
            count(*) FILTER (WHERE p.key='project' AND m.id='passport-media-vesti' AND m._order=3 AND m.status='draft' AND m.type='video' AND m.url IS NULL)::int AS vesti
            FROM public.passport_pages_media_coverage m JOIN public.passport_pages p ON p.id=m._parent_id`);
          const row = seeded.rows[0];
          if (row.total !== 3 || row.ircity !== 1 || row.yandex !== 1 || row.vesti !== 1) {
            throw new Error("Passport media initialization differs from the three approved seed records.");
          }
          const versions = await client.query("SELECT count(*)::int AS count FROM public._passport_pages_v_version_media_coverage");
          if (versions.rows[0].count !== 0) throw new Error("Unexpected passport media version initialization.");
          addedPassportMedia = row.total;
        }
        // Verify before writing the ledger and committing so a marker mismatch rolls back.
        const appliedSchema = await readSchemaMarkers(client, migration);
        if (!appliedSchema.complete) throw new Error(`Schema verification failed for ${migration.name}: ${appliedSchema.missing.join(", ")}.`);
        const nextBatch = await client.query("SELECT COALESCE(MAX(batch), 0) + 1 AS next FROM public.payload_migrations");
        await client.query(
          "INSERT INTO public.payload_migrations (name, batch, created_at, updated_at) VALUES ($1, $2, now(), now())",
          [migration.name, nextBatch.rows[0].next],
        );
        await client.query("COMMIT");
        plan.push({ name: migration.name, action: "applied" });
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }

      const schema = await readSchemaMarkers(client, migration);
      if (!schema.complete) throw new Error(`Schema verification failed for ${migration.name}: ${schema.missing.join(", ")}.`);
    }

    const afterCounts = await readTableCounts(client);
    assertExistingRowsUnchanged(beforeCounts, afterCounts, addedHomePlaces);
    const ledger = await client.query(
      "SELECT name FROM public.payload_migrations WHERE name = ANY($1::text[]) ORDER BY name",
      [MIGRATIONS.map(({ name }) => name)],
    );
    const result = {
      status: apply ? "CMS_OWNER_MIGRATION_APPLY_PASS" : "CMS_OWNER_MIGRATION_DRY_RUN_PASS",
      target: target.production ? "production" : "isolated-rehearsal",
      database: target.databaseName,
      migrations: plan,
      existingTableCountsPreserved: addedHomePlaces === 0,
      initializedHomePlaces: addedHomePlaces,
      initializedPassportMedia: addedPassportMedia,
      appliedLedgerEntries: ledger.rows.map((row) => row.name),
    };
    console.log(JSON.stringify(result));
    return result;
  } finally {
    await client.end();
  }
}

run().catch((error) => {
  console.error(JSON.stringify({ status: "CMS_OWNER_MIGRATION_FAILED", message: safeErrorMessage(error) }));
  process.exitCode = 1;
});
