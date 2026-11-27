import pg from "pg";
import os from "node:os";
import nextEnv from "@next/env";
import { phaseASchemaStatements } from "../payload/migrations/20261127_160900_phase_a_content.ts";
import { assertProductionTarget } from "../lib/phase-a-production-safety.mjs";

nextEnv.loadEnvConfig(process.cwd());

async function main() {
  const argv = new Map();
  for (let index = 2; index < process.argv.length; index += 1) {
    if (process.argv[index].startsWith("--")) argv.set(process.argv[index], process.argv[index + 1] && !process.argv[index + 1].startsWith("--") ? process.argv[++index] : true);
  }
  const expectedDatabase = argv.get("--expected-database");
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !expectedDatabase) throw new Error("DATABASE_URL and --expected-database are required.");
  const target = new URL(connectionString);
  const databaseName = target.pathname.slice(1);
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(target.hostname);
  const rehearsal = localHost && databaseName.startsWith("polezno_editor_phase_a_");
  const production = databaseName === "polezno_production";
  if (databaseName !== expectedDatabase) throw new Error("DATABASE_URL does not match --expected-database.");
  if (!rehearsal && !production) throw new Error("Migration target must be a named Phase A rehearsal DB or polezno_production.");
  let backupMetadata = null;
  if (production) {
    if (!argv.has("--allow-production")) throw new Error("Production migration requires explicit --allow-production.");
    backupMetadata = assertProductionTarget({ root: process.cwd(), expectedDatabase, expectedHostname: argv.get("--expected-hostname"), expectedSha: argv.get("--expected-sha"), backupId: argv.get("--backup-id"), databaseName });
  } else if (!argv.has("--rehearsal")) {
    throw new Error("Migration rehearsal requires explicit --rehearsal.");
  }

  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query("BEGIN");
    const previous = await client.query("SELECT id FROM payload_migrations WHERE name = $1 LIMIT 1", ["20261127_160900_phase_a_content"]);
    let applied = false;
    if (previous.rowCount === 0) {
      const schema = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('business_services','excursions_pricing_options','_business_services_v')");
      if (schema.rowCount !== 0) throw new Error("Phase A schema exists without its Payload migration ledger entry; refusing to guess state.");
      for (const statement of phaseASchemaStatements) await client.query(statement);
      const batch = await client.query("SELECT COALESCE(MAX(batch), 0) + 1 AS batch FROM payload_migrations");
      const now = new Date();
      await client.query("INSERT INTO payload_migrations (name, batch, created_at, updated_at) VALUES ($1, $2, $3, $3)", ["20261127_160900_phase_a_content", batch.rows[0]?.batch ?? 1, now]);
      applied = true;
    }
    if (production) {
      for (const table of ["users", "leads", "excursions", "media"]) {
        const result = await client.query(`SELECT count(*)::bigint AS total FROM ${table}`);
        if (BigInt(result.rows[0].total) < BigInt(backupMetadata.baselineCounts[table])) {
          throw new Error(`Production migration found fewer ${table} records than the pre-migration backup baseline; transaction rolled back.`);
        }
      }
    }
    await client.query("COMMIT");
    console.log(`PHASE_A_MIGRATION_PASS database=${databaseName} host=${os.hostname()} applied=${applied} repeatSafe=${!applied} statements=${phaseASchemaStatements.length}`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Phase A migration failed.");
  process.exitCode = 1;
});
