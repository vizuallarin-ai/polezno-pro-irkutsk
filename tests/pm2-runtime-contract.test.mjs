import test from "node:test";
import assert from "node:assert/strict";
import { assertPm2PortOwnership, assertPm2Process, normalizePm2Process } from "../lib/pm2-runtime-contract.mjs";

const pm2JlistFixture = [{
  pid: 4217,
  name: "polezno-production",
  pm2_env: {
    status: "online",
    restart_time: 0,
    exec_interpreter: "/var/www/polezno-shared/runtime/node-v22.23.5/bin/node",
    pm_cwd: "/var/www/polezno",
    env: { PORT: "3001", DATABASE_URL: "must-never-be-returned" },
  },
}];

test("normalizes the actual PM2 jlist contract without exposing env values", () => {
  const normalized = normalizePm2Process(pm2JlistFixture, "polezno-production");
  assert.deepEqual(normalized, {
    name: "polezno-production",
    status: "online",
    pid: 4217,
    restarts: 0,
    interpreter: "/var/www/polezno-shared/runtime/node-v22.23.5/bin/node",
    cwd: "/var/www/polezno",
    port: 3001,
  });
  assert.equal(JSON.stringify(normalized).includes("DATABASE_URL"), false);
});

test("rejects missing required PM2 fields instead of inventing defaults", () => {
  const malformed = structuredClone(pm2JlistFixture);
  delete malformed[0].pm2_env.pm_cwd;
  assert.throws(() => normalizePm2Process(malformed, "polezno-production"), /required field cwd/);
});

test("asserts runtime fields and verifies the actual socket owner separately", () => {
  const normalized = normalizePm2Process(pm2JlistFixture, "polezno-production");
  assert.equal(assertPm2Process(normalized, { status: "online", cwd: "/var/www/polezno" }), normalized);
  assert.equal(assertPm2PortOwnership(normalized, 3001, "LISTEN 0 511 0.0.0.0:3001 0.0.0.0:* users:((\"node\",pid=4217,fd=22))"), true);
  assert.throws(() => assertPm2PortOwnership(normalized, 3000, "LISTEN 0 511 0.0.0.0:3000 0.0.0.0:* users:((\"node\",pid=9,fd=22))"), /does not exclusively own/);
});
