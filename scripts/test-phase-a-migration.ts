import pg from "pg";
import { phaseASchemaStatements } from "../payload/migrations/20261127_160900_phase_a_content";

async function main() {
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required.");
const url = new URL(connectionString);
const databaseName = url.pathname.slice(1);
if (
  !["localhost", "127.0.0.1", "::1"].includes(url.hostname) ||
  databaseName !== "polezno_editor_phase_a_runner"
) {
  throw new Error("Refusing migration test outside localhost polezno_editor_phase_a_runner.");
}

const client = new pg.Client({ connectionString });
await client.connect();
try {
  const oldExcursion = await client.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM excursions WHERE slug = $1",
    ["migration-fixture-excursion"],
  );
  const oldLead = await client.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM leads WHERE email = $1",
    ["migration@example.invalid"],
  );
  if (oldExcursion.rows[0]?.count !== "1" || oldLead.rows[0]?.count !== "1") {
    throw new Error("Expected old schema fixtures are missing; restore baseline before rehearsal.");
  }

  const existing = await client.query<{ id: number }>(
    "SELECT id FROM payload_migrations WHERE name = $1 LIMIT 1",
    ["20261127_160900_phase_a_content"],
  );
  if (existing.rowCount === 0) {
    const schema = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('business_services','excursions_pricing_options','_business_services_v')");
    if (schema.rowCount !== 0) throw new Error("Phase A objects exist without migration ledger; refusing to guess.");
    await client.query("BEGIN");
    try {
      for (const statement of phaseASchemaStatements) await client.query(statement);
      await client.query("INSERT INTO payload_migrations (name, batch, created_at, updated_at) VALUES ($1, 999, now(), now())", ["20261127_160900_phase_a_content"]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }

  const checks = await client.query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('business_services', 'excursions_pricing_options', '_business_services_v')",
  );
  if (checks.rowCount !== 3) throw new Error("Phase A schema objects are incomplete.");
  const afterExcursion = await client.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM excursions WHERE slug = $1",
    ["migration-fixture-excursion"],
  );
  const afterLead = await client.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM leads WHERE email = $1",
    ["migration@example.invalid"],
  );
  if (afterExcursion.rows[0]?.count !== "1" || afterLead.rows[0]?.count !== "1") {
    throw new Error("Existing excursion or CRM lead changed during additive migration.");
  }
  console.log(`PHASE_A_MIGRATION_SQL_PASS statements=${phaseASchemaStatements.length} applied=${existing.rowCount === 0} repeatSafe=${existing.rowCount !== 0} oldExcursionPreserved=1 oldLeadPreserved=1 newSchemaObjects=${checks.rowCount}`);
} finally {
  await client.end();
}
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
