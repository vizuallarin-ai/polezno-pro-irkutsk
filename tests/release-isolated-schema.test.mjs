import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assertMigratedReleaseReport, assertReleaseColumns, EXPECTED_RELEASE_MIGRATIONS, releaseDatabaseName, RELEASE_READ_ONLY_PGOPTIONS } from "../lib/release-isolated-schema.mjs";

const database = "irkportal_phase15_rel20261224215500ab1104";
const url = "postgresql://phase15_builder_fixture:fake@localhost:5432/" + database;
const good = () => ({
  status: "CMS_OWNER_MIGRATION_DRY_RUN_PASS", target: "isolated-rehearsal", database,
  existingTableCountsPreserved: true,
  migrations: EXPECTED_RELEASE_MIGRATIONS.map(name => ({ name, action: "already-applied" })),
  appliedLedgerEntries: [...EXPECTED_RELEASE_MIGRATIONS],
});
test("release migration exact list matches official runner", () => {
  const runner = readFileSync(new URL("../scripts/migrate-owner-experience.mjs", import.meta.url), "utf8");
  assert.deepEqual([...runner.matchAll(/name: "(\d{8}_\d{6}_[a-z_]+)",/gu)].map(m => m[1]), EXPECTED_RELEASE_MIGRATIONS);
  assert.equal(EXPECTED_RELEASE_MIGRATIONS.length, 26);
  const payloadRegistry=readFileSync(new URL("../payload/migrations/index.ts",import.meta.url),"utf8");
  const officialNames=[...payloadRegistry.matchAll(/name:\s*["'](\d{8}_\d{6}_[a-z_]+)["']/gu)].map(m=>m[1]).filter(name=>EXPECTED_RELEASE_MIGRATIONS.includes(name));
  assert.deepEqual(officialNames,EXPECTED_RELEASE_MIGRATIONS);
  assert.equal(releaseDatabaseName(url), database);
  assert.doesNotThrow(() => assertMigratedReleaseReport(good(), database));
});
test("release denies wrong DB, incomplete markers or ledger, and connection overrides", () => {
  assert.throws(() => releaseDatabaseName(url + "?options=-c%20default_transaction_read_only=off"));
  assert.throws(() => releaseDatabaseName(url.replace(database, "polezno_production")));
  assert.throws(() => assertMigratedReleaseReport(good(), database + "x"));
  const marker = good(); marker.migrations.at(-1).action = "apply";
  assert.throws(() => assertMigratedReleaseReport(marker, database), /markers/);
  const ledger = good(); ledger.appliedLedgerEntries.pop();
  assert.throws(() => assertMigratedReleaseReport(ledger, database), /ledger/);
  const duplicates = good(); duplicates.appliedLedgerEntries[18] = duplicates.appliedLedgerEntries[17];
  assert.throws(() => assertMigratedReleaseReport(duplicates, database), /ledger/);
});
test("canonical app columns mandatory, additional private or historical columns preserved", () => {
  assert.doesNotThrow(() => assertReleaseColumns(new Set(["leads.id"]), new Set(["leads.id", "owner_inbox.event_id"])));
  assert.throws(() => assertReleaseColumns(new Set(["leads.id"]), new Set(["owner_inbox.event_id"])), /Missing canonical/);
  assert.throws(() => assertReleaseColumns(new Set(), new Set()), /empty/);
});
test("isolated build uses read-only guarded migrations rather than development schema push", () => {
  const build = readFileSync(new URL("../scripts/build-release-isolated.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(build, /npm run db:push/u);
  assert.match(build, /PGOPTIONS: RELEASE_READ_ONLY_PGOPTIONS/u);
  assert.equal(RELEASE_READ_ONLY_PGOPTIONS, "-c default_transaction_read_only=on");
  assert.match(build, /--rehearsal/u);
  assert.match(build, /NODE_OPTIONS: "--max-old-space-size=4096"/u);
  assert.doesNotMatch(build.slice(build.indexOf("const allowedBuildEnvironment"), build.indexOf("const sanitizedBuildEnvironment")), /"NODE_OPTIONS"/u);
  assert.match(build, /verify-release-schema\.mjs/u);
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.match(pkg.scripts["db:push"], /push-db-schema/u);
});

test("external source archive includes and requires canonical schema verifier", () => {
  const runner = readFileSync(new URL("../scripts/release-external.mjs", import.meta.url), "utf8");
  const source = runner.slice(runner.indexOf("function prepareBuildSource("), runner.indexOf("function createBuildEnvironment("));
  assert.match(source, /const buildScripts = \[[\s\S]*?"scripts\/verify-release-schema\.mjs",[\s\S]*?\];/u);
  assert.match(source, /!sourcePaths\.includes\("scripts\/verify-release-schema\.mjs"\)/u);
});
