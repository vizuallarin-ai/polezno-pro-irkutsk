import assert from "node:assert/strict";
import test from "node:test";
import {
  assertDisposableDatabaseUrl,
  isAllowedLocalBuildDatabaseUrl,
} from "../lib/build-database-guard";

test("accepts a least-privilege loopback build database", () => {
  const url = "postgresql://phase15_builder_local:sample@127.0.0.1:5432/irkportal_phase15_build";
  assert.equal(isAllowedLocalBuildDatabaseUrl(url), true);
  assert.doesNotThrow(() => assertDisposableDatabaseUrl(url));
});

test("rejects local build URLs with an unapproved role, database, or host", () => {
  assert.throws(() => assertDisposableDatabaseUrl(
    "postgresql://postgres:sample@127.0.0.1:5432/irkportal_phase15_build",
  ));
  assert.throws(() => assertDisposableDatabaseUrl(
    "postgresql://phase15_builder_local:sample@127.0.0.1:5432/polezno_production",
  ));
  assert.throws(() => assertDisposableDatabaseUrl(
    "postgresql://phase15_builder_local:sample@db.example:5432/irkportal_phase15_build",
  ));
});
