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

  // Exercise the ccdc7c3 -> 2b22865 excursion columns against isolated temp
  // tables. This runs in a transaction that always rolls back and cannot
  // mutate the rehearsal database's existing public schema.
  await client.query("BEGIN");
  try {
    await client.query("CREATE TEMP TABLE excursions (id serial PRIMARY KEY)");
    await client.query("CREATE TEMP TABLE _excursions_v (id serial PRIMARY KEY)");
    await client.query("INSERT INTO excursions DEFAULT VALUES");
    await client.query("INSERT INTO _excursions_v DEFAULT VALUES");
    await client.query("SET LOCAL search_path = pg_temp, public");
    for (const statement of phaseASchemaStatements.slice(0, 16)) {
      await client.query(statement);
    }
    const baselineColumns = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count
       FROM information_schema.columns
       WHERE table_schema LIKE 'pg_temp_%'
         AND table_name IN ('excursions', '_excursions_v')
         AND column_name IN (
           'owner_content_id', 'version_owner_content_id',
           'source_reference', 'version_source_reference',
           'duration_text', 'version_duration_text',
           'meeting_point', 'version_meeting_point', 'transport', 'version_transport',
           'pricing_details', 'version_pricing_details',
           'owner_terms_confirmed', 'version_owner_terms_confirmed'
         )`,
    );
    if (baselineColumns.rows[0]?.count !== 14) {
      throw new Error("Production-code baseline excursion columns are incomplete.");
    }
    const fixtures = await client.query<{ excursions: number; versions: number }>(
      "SELECT (SELECT count(*)::int FROM excursions) AS excursions, (SELECT count(*)::int FROM _excursions_v) AS versions",
    );
    if (fixtures.rows[0]?.excursions !== 1 || fixtures.rows[0]?.versions !== 1) {
      throw new Error("Supplemental migration statements changed existing fixture rows.");
    }
    await client.query("ROLLBACK");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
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
