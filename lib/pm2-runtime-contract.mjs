const REQUIRED_PM2_FIELDS = ["name", "status", "pid", "restarts", "interpreter", "cwd"];

export function normalizePm2Process(processList, name) {
  if (!Array.isArray(processList) || typeof name !== "string") {
    throw new Error("PM2 process data must be an array and a process name.");
  }

  const process = processList.find((candidate) => candidate?.name === name);
  if (!process || !process.pm2_env || typeof process.pm2_env !== "object") {
    throw new Error(`PM2 process ${name} is missing.`);
  }

  const env = process.pm2_env;
  const normalized = {
    name: process.name,
    status: env.status ?? null,
    pid: Number(process.pid) || null,
    restarts: Number.isSafeInteger(env.restart_time) ? env.restart_time : null,
    interpreter: env.exec_interpreter ?? null,
    cwd: env.pm_cwd ?? null,
    port: Number(env.env?.PORT) || null,
  };

  for (const field of REQUIRED_PM2_FIELDS) {
    if (normalized[field] === null || normalized[field] === "") {
      throw new Error(`PM2 process ${name} is missing required field ${field}.`);
    }
  }
  if (!Number.isSafeInteger(normalized.pid) || normalized.pid < 1) {
    throw new Error(`PM2 process ${name} has an invalid PID.`);
  }
  if (!Number.isSafeInteger(normalized.restarts) || normalized.restarts < 0) {
    throw new Error(`PM2 process ${name} has an invalid restart count.`);
  }
  if (normalized.port !== null && (!Number.isSafeInteger(normalized.port) || normalized.port < 1)) {
    throw new Error(`PM2 process ${name} has an invalid port.`);
  }

  return normalized;
}

export function assertPm2Process(process, expected) {
  const mismatches = Object.entries(expected).filter(([field, value]) => process[field] !== value);
  if (mismatches.length) {
    throw new Error(`PM2 process ${process.name} does not match expected ${mismatches.map(([field]) => field).join(", ")}.`);
  }
  return process;
}

export function assertPm2PortOwnership(process, port, listenerOutput) {
  const listeners = String(listenerOutput).split(/\r?\n/).filter((line) => line.trim());
  if (!Number.isSafeInteger(port) || port < 1 || listeners.length !== 1 || !listeners[0].includes(`pid=${process.pid},`)) {
    throw new Error(`PM2 process ${process.name} does not exclusively own port ${port}.`);
  }
  return true;
}
