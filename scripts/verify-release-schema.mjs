#!/usr/bin/env node
import assert from "node:assert/strict";
import pg from "pg";
import { assertDisposableDatabaseUrl, verifyRuntimeDatabaseHandshake } from "../lib/build-database-guard.ts";
import { assertReleaseColumns, releaseDatabaseName, RELEASE_READ_ONLY_PGOPTIONS } from "../lib/release-isolated-schema.mjs";

const url = process.env.DATABASE_URL || "";
assertDisposableDatabaseUrl(url);
const database = releaseDatabaseName(url);
assert.equal(process.env.NODE_ENV, "production");
assert.equal(process.env.PGOPTIONS, RELEASE_READ_ONLY_PGOPTIONS);
await verifyRuntimeDatabaseHandshake(url);
const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 8000 });
await client.connect();
try {
  await client.query("BEGIN READ ONLY");
  const mode = await client.query("SHOW transaction_read_only");
  assert.equal(mode.rows[0].transaction_read_only, "on");
  const { getPayload } = await import("payload");
  const { getTableName, getTableColumns, is } = await import("drizzle-orm");
  const { PgTable } = await import("drizzle-orm/pg-core");
  const { default: config } = await import("../payload.config.ts");
  const payload = await getPayload({ config });
  assert.equal(payload.db.push, false, "Canonical adapter must not push schema");
  const expected = new Set();
  const tables = new Set();
  for (const value of Object.values(payload.db.schema)) {
    if (!is(value, PgTable)) continue;
    const table = getTableName(value);
    tables.add(table);
    for (const column of Object.values(getTableColumns(value))) expected.add(table + "." + column.name);
  }
  const actual = new Set((await client.query(`SELECT c.relname table_name,a.attname column_name
    FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid
    JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped`)).rows
    .map(row => row.table_name + "." + row.column_name));
  assertReleaseColumns(expected, actual);
  await client.query("ROLLBACK");
  console.log(JSON.stringify({ status: "RELEASE_CANONICAL_SCHEMA_PASS", database, tables: tables.size, columns: expected.size, readonly: true }));
} finally {
  await client.end();
}
process.exit(0);
