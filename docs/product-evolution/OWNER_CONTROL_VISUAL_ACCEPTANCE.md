# Owner private control center: responsive visual acceptance

Exact combined release-like local candidate `116959ac745c99cbb51007c270ddb272bacce26b`, based on accepted A2 main `aeb93246a834cdd2b07feb3819b97a5b21250cae`. UI change `79228cbab659923b19354e37463cc0db67db0fc3`. No production mutations, push or real device subscription.

## What changed
- Existing authenticated owner inbox presentation refined: forest/neutral identity, actual unread count, refresh and read/unread groups, explicit actions, mobile touch target and desktop split layout. No new data model or duplicated CRM records. Existing Payload admin component retained with shared data logic.
- Distinct install, push status, security/logout controls; no unsupported delivery claim. Status is unavailable when server configuration absent. Existing owner scope, role/auth, private no-store, no cache/replay and generic notification protections unchanged.
- Unread value unavailable when fetch fails instead of fabricated zero. Stale refresh/ack guarded after unmount; badge fallback retained.

## Gates passed
- Exact WSL Node22 offline npm ci from lockfile. Official web-push@4 ESM import passes; 15 new package tarballs obtained from official registry through Windows npm pack, added to WSL cache; no shared node_modules modification.
- Guarded synthetic migration dry-run/apply/idempotent PASS (13 owner migration stages), TypeScript PASS, 24 focused dashboard/editorial/registry/badge tests PASS.
- Exact production-like build PASS; local port 3176, database `irkportal_phase15_rel20261224131500ab1103`, dependency path `/root/.cache/irkportal-closeout-tools/owner-visual-116959ac/node_modules`.
- Actual public synthetic event submissions into copied A2 fixture (zero existing leads before test), isolated actual browser login for owner/editor/developer. Owner count 2 then 1 after ACK, both groups displayed and actual data; after second ACK 0 with mocked OS badge clear. Editor/developer/anon private API denied. Both Today and A2 page-preview link present for all staff, private owner-center link owner only.
- Visual browser 1440/390/320: no horizontal overflow, six visible interactive targets at each viewport, minimum 44px. Independent agent inspected all three screenshots: clean hierarchy, no clipping. Desktop screenshot captured before worker-ready status updated; mobile captures show available installation, actual installed app remains unverified.
- DEV05 real browser replay PASS (all 3 role registries, 552/497/552, public slot), DEV06 real browser replay PASS (3 roles x 3 dimensions, proper preview isolation).
- Harness first attempt hit redirect assertion for already authenticated non-owner ending at /admin rather than /admin/login; second transient hidden streaming Today element caused strict selector failure. Corrected harness to verify no private UI and wait for settled one visible dashboard. Reused the same two synthetic submissions rather than duplicate. No application changes were needed.

Evidence: `Artifacts/product-evolution/OWNER_CONTROL_VISUAL` contains owner-control-browser.json, DEV05-combined.json, DEV06-combined.json and owner-control-1440.png/-390.png/-320.png.
Real device install, actual provider delivery and native system badge still unverified, require owner opt-in and production delivery pilot separately.
