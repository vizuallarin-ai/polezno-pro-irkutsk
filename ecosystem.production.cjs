/* eslint-disable @typescript-eslint/no-require-imports -- PM2 loads CommonJS ecosystem files. */
const fs = require("node:fs");

const envPath = "/var/www/polezno-shared/env/production.env";
const productionNode = "/var/www/polezno-shared/runtime/node-v22.23.5/bin/node";
const parsedEnv = {};
if (fs.existsSync(envPath)) for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const index = trimmed.indexOf("=");
  if (index < 1) continue;
  const key = trimmed.slice(0, index).trim();
  let value = trimmed.slice(index + 1).trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  parsedEnv[key] = value;
}

module.exports = {
  apps: [{
    name: "polezno-production",
    cwd: "/var/www/polezno",
    script: "node_modules/next/dist/bin/next",
    args: "start --port 3001",
    interpreter: productionNode,
    instances: 1,
    exec_mode: "fork",
    autorestart: true,
    max_restarts: 10,
    min_uptime: "10s",
    restart_delay: 3000,
    exp_backoff_restart_delay: 1000,
    kill_timeout: 8000,
    listen_timeout: 15000,
    max_memory_restart: "900M",
    env: { ...parsedEnv, NODE_ENV: "production", PORT: "3001" },
    env_production: { ...parsedEnv, NODE_ENV: "production", PORT: "3001" },
  }],
};
