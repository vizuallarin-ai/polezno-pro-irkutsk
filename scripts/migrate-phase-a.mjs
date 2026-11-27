import pg from "pg";
import { phaseASchemaStatements } from "../payload/migrations/20261127_160900_phase_a_content.ts";

async function main() {
  const argv = new Set(process.argv.slice(2));
  const index = process.argv.indexOf("--expected-database");
  const expectedDatabase = index >= 0 ? process.argv[index + 1] : undefined;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !expectedDatabase) throw new Error("DATABASE_URL and --expected-database are required.");
  const target = new URL(connectionString);
  const databaseName = target.pathname.slice(1);
  const local = ["localhost", "127.0.0.1", "::1"].includes(target.hostname);
  if (databaseName !== expectedDatabase) throw new Error("DATABASE_URL does not match --expected-database.");
  if (local && !databaseName.startsWith("polezno_editor_phase_a_")) throw new Error("Local migration is restricted to named Phase A disposable databases.");
  if (!local && (!argv.has("--allow-production") || !argv.has("--backup-id"))) {
    throw new Error("Remote migration requires --allow-production and a verified --backup-id.");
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
    await client.query("COMMIT");
    console.log(`PHASE_A_MIGRATION_PASS database=${databaseName} applied=${applied} repeatSafe=${!applied} statements=${phaseASchemaStatements.length}`);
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
