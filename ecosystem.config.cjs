// The public production process uses one stable directory and port 3001.
// Staging remains a separately managed process and is not started by this file.
/* eslint-disable @typescript-eslint/no-require-imports -- PM2 loads CommonJS ecosystem files. */
module.exports = require("./ecosystem.production.cjs");
