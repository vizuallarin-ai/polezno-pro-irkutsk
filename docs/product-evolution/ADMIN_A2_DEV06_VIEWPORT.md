# ADMIN A2 / DEV-06 - published page viewport shell

Scope: first practical read-only visual preview, not a second CMS or WYSIWYG. DEV-05 registry is authoritative. Entry: Today → Page preview (/admin/page-preview). Authenticated Payload users with existing staff rights only; role-filtered metadata server-side and no record values or secrets in the model. Native CMS remains the only write surface.

- Fixed public routes and allowlisted category paths are derived from the registry; no user-supplied URL, draft token or guessed slug. Unresolved collection records and media-usage fields offer only the existing collection editing list. Conditional fields do not pretend to be rendered.
- Published same-origin iframe has sandbox allowing same origin only, not scripts/forms/popups/top navigation. Parent blocks click/form actions and can scroll/highlight existing heading slots or known anchors. Width choices 1440/390/320 are actual iframe viewport widths; frame is scaled to fit without horizontal outer scroll. SSR snapshot may omit script-only interactivity; opening the actual published page separately remains available.
- Select page, search role-allowed fields, inspect storage and field path, open existing Payload editor in new tab, reload published preview manually after native save. No direct writes, new data storage, schema or endpoint. Native editor tab deep-focus and per-record exact preview remain later work rather than a guessed field ID.
- DEV-07 verified media usage/rights and DEV-08 save/revalidation/version conflict remain unimplemented. This is not full A2 acceptance.

Tests: page-preview + registry/schema; exact candidate browser harness verifies anonymous redirect, all three staff roles, native edit links, sandbox, 1440/390/320 viewport and parent overflow, actual public slot and unresolved record behavior using synthetic QA accounts only.
