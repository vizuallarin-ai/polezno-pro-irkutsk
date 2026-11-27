#!/usr/bin/env node
console.error("Use the guarded single-directory runner: npm run deploy:prod -- --expected-hostname cv8301755.novalocal --expected-sha <sha> --backup-id <UTC-stamp> --execute");
console.error("The historical deploy-prod command no longer performs git pull, db:push, or PM2 restart.");
process.exit(2);
