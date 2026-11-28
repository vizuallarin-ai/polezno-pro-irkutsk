/** Apply the Phase B.1 schema only to an explicitly named local disposable DB. */
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { up } from "../payload/migrations/20261128_100000_phase_b_passport.ts";

const migrationName = "20261128_100000_phase_b_passport";
const args = process.argv.slice(2);
const targetIndex = args.indexOf("--database");
const expectedName = targetIndex >= 0 ? args[targetIndex + 1] : undefined;
if (!args.includes("--apply") || !expectedName || !process.env.DATABASE_URL) {
  throw new Error("Use --apply --database <disposable-name> with DATABASE_URL set.");
}
const target = new URL(process.env.DATABASE_URL);
const databaseName = decodeURIComponent(target.pathname.slice(1));
if (
  !["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
  !/^polezno_editor_phase_b1_[a-z0-9_]+$/.test(databaseName) ||
  databaseName !== expectedName
) {
  throw new Error("Refusing target: only the explicitly named local polezno_editor_phase_b1_* database is allowed.");
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const current = await client.query("SELECT current_database() AS name");
  if (current.rows[0]?.name !== databaseName) throw new Error("Connected database differs from requested target.");
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [migrationName]);
  const previous = await client.query("SELECT id FROM payload_migrations WHERE name = $1 LIMIT 1", [migrationName]);
  if (previous.rowCount) {
    await client.query("COMMIT");
    console.log(`PHASE_B_MIGRATION_NOOP database=${databaseName}`);
  } else {
    const existing = await client.query(
      "SELECT to_regclass('public.passport_pages') AS pages, to_regclass('public.passport_categories') AS categories, to_regclass('public._partners_v') AS partner_versions",
    );
    if (Object.values(existing.rows[0]).some(Boolean)) {
      throw new Error("Phase B schema exists without a migration ledger entry; refusing to guess.");
    }
    await up({ db: drizzle(client) });
    const batch = await client.query("SELECT COALESCE(MAX(batch), 0) + 1 AS next FROM payload_migrations");
    await client.query(
      "INSERT INTO payload_migrations (name, batch, created_at, updated_at) VALUES ($1, $2, now(), now())",
      [migrationName, batch.rows[0].next],
    );
    await client.query("COMMIT");
    console.log(`PHASE_B_MIGRATION_PASS database=${databaseName}`);
  }
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
