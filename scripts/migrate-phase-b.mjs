#!/usr/bin/env node
import pg from "pg";
import os from "node:os";
import nextEnv from "@next/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { up as passportUp } from "../payload/migrations/20261128_100000_phase_b_passport.ts";
import { up as partnerEnumUp } from "../payload/migrations/20261128_110000_phase_b_partner_program_enum.ts";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";

nextEnv.loadEnvConfig(process.cwd());
const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i].startsWith("--")) args.set(process.argv[i], process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true);
}
const connectionString = process.env.DATABASE_URL;
const expectedDatabase = args.get("--expected-database");
if (!connectionString || !expectedDatabase) throw new Error("DATABASE_URL and --expected-database are required.");
const url = new URL(connectionString);
const databaseName = decodeURIComponent(url.pathname.slice(1));
const rehearsal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname) && /^polezno_editor_phase_b1_[a-z0-9_]+$/.test(databaseName) && args.has("--rehearsal");
const production = databaseName === "polezno_production" && args.has("--allow-production");
if (databaseName !== expectedDatabase || (!rehearsal && !production)) throw new Error("Refusing target: use a named local Phase B.1 rehearsal DB or explicit production guards.");
let backupMetadata = null;
if (production) {
  backupMetadata = assertProductionTarget({ root: process.cwd(), expectedDatabase, expectedHostname: args.get("--expected-hostname"), expectedSha: args.get("--expected-sha"), backupId: args.get("--backup-id"), databaseName });
  if (process.env.NODE_ENV !== "production" || os.hostname() !== "cv8301755.novalocal") throw new Error("Production hostname/runtime guard failed.");
}
const apply = args.has("--apply");

const migrations = [
  { name: "20261128_100000_phase_b_passport", up: passportUp, signature: ["passport_pages", "passport_categories", "_partners_v"] },
  { name: "20261128_110000_phase_b_partner_program_enum", up: partnerEnumUp, signature: [] },
];
const client = new pg.Client({ connectionString, connectionTimeoutMillis: 8000 });
await client.connect();
try {
  const identity = await client.query("SELECT current_database() AS name, inet_server_addr()::text AS address");
  if (identity.rows[0]?.name !== databaseName) throw new Error("Connected DB identity differs from requested database.");
  const before = await client.query("SELECT (SELECT count(*) FROM users)::bigint AS users, (SELECT count(*) FROM leads)::bigint AS leads, (SELECT count(*) FROM excursions)::bigint AS excursions, (SELECT count(*) FROM business_services)::bigint AS business_services, (SELECT count(*) FROM media)::bigint AS media, (SELECT count(*) FROM photos)::bigint AS photos");
  const db = drizzle(client);
  const plan = [];
  for (const migration of migrations) {
    if (!apply) {
      const ledger = await client.query("SELECT 1 FROM payload_migrations WHERE name = $1 LIMIT 1", [migration.name]);
      if (!ledger.rowCount && migration.name === migrations[0].name) {
        const presence = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name = ANY($1::text[])", [migration.signature]);
        if (presence.rowCount) throw new Error("Passport schema exists without its migration ledger entry; refusing to infer state.");
      }
      plan.push({ name: migration.name, action: ledger.rowCount ? "already-applied" : "apply" });
      continue;
    }
     await client.query("BEGIN");
     try {
       await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [migration.name]);
       const ledger = await client.query("SELECT 1 FROM payload_migrations WHERE name = $1 LIMIT 1", [migration.name]);
       if (!ledger.rowCount) {
         if (migration.name === migrations[0].name) {
           const presence = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name = ANY($1::text[])", [migration.signature]);
           if (presence.rowCount) throw new Error("Passport schema exists without its migration ledger entry; refusing to infer state.");
         }
         await migration.up({ db });
         const batch = await client.query("SELECT COALESCE(MAX(batch), 0) + 1 AS next FROM payload_migrations");
         await client.query("INSERT INTO payload_migrations (name, batch, created_at, updated_at) VALUES ($1, $2, now(), now())", [migration.name, batch.rows[0].next]);
       }
       await client.query("COMMIT");
       plan.push({ name: migration.name, action: ledger.rowCount ? "already-applied" : "applied" });
     } catch (error) {
       await client.query("ROLLBACK");
       throw error;
     }
    }
  if (!apply) {
    console.log(JSON.stringify({ status: "PHASE_B_MIGRATION_DRY_RUN", database: databaseName, host: os.hostname(), plan }, null, 2));
  } else {
    const checks = await client.query(`
    SELECT
      to_regclass('public.passport_pages') IS NOT NULL AS passport_pages,
      to_regclass('public.passport_pages_rels') IS NOT NULL AS passport_relations,
      to_regclass('public._passport_pages_v') IS NOT NULL AS passport_versions,
      to_regclass('public._partners_v') IS NOT NULL AS partner_versions,
      EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='enum_leads_task_type' AND e.enumlabel='partner_program') AS partner_program_enum,
      (SELECT count(*) FROM users) AS users,
      (SELECT count(*) FROM leads) AS leads,
      (SELECT count(*) FROM excursions) AS excursions,
      (SELECT count(*) FROM business_services) AS business_services,
      (SELECT count(*) FROM media) AS media,
      (SELECT count(*) FROM photos) AS photos
  `);
    const state = checks.rows[0];
    if (![state.passport_pages, state.passport_relations, state.passport_versions, state.partner_versions, state.partner_program_enum].every(Boolean)) throw new Error("Phase B schema verification failed.");
    const after = ["users", "leads", "excursions", "business_services", "media", "photos"];
    for (const key of after) {
      if (BigInt(state[key]) !== BigInt(before.rows[0][key])) throw new Error(`Migration unexpectedly changed ${key} record count.`);
      if (backupMetadata && ["users", "leads", "excursions", "media"].includes(key) && BigInt(state[key]) < BigInt(backupMetadata.baselineCounts[key])) throw new Error(`Migration count fell below fresh-backup baseline for ${key}.`);
    }
    console.log(JSON.stringify({ status: "PHASE_B_MIGRATION_PASS", database: databaseName, host: os.hostname(), schema: state, ledger: (await client.query("SELECT name FROM payload_migrations WHERE name = ANY($1::text[]) ORDER BY name", [migrations.map((item) => item.name)])).rows.map((row) => row.name) }, null, 2));
  }
} finally { await client.end(); }
