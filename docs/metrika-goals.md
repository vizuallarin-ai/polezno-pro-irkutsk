# Yandex Metrika goals — cabinet setup

**Code status:** READY (`lib/analytics-events.ts`)  
**Cabinet status:** EXTERNAL VERIFICATION PENDING until events appear in reports

Metrika loads with `lazyOnload`. Events fired before its client shim is ready are
kept in a bounded in-memory queue and flushed once after initialization. The
queue carries only the existing sanitized event contract and is not persisted.
Verify this in an isolated browser with requests to `mc.yandex.ru` intercepted;
do not submit synthetic leads to the production counter.

Counter ID: `NEXT_PUBLIC_YANDEX_METRIKA_ID` (default in code if unset: see `yandex-metrika.tsx`)

## Goals to create (JavaScript event / reachGoal)

| Goal ID / name | When it fires |
|----------------|---------------|
| `lead_form_success` | Successful `/api/leads` response in forms |
| `lead_form_submit` | Submit click |
| `lead_form_error` | Failed submit |
| `business_cta_click` | B2B CTA |
| `hero_cta_click` | Hero primary CTA |
| `route_view` | Route detail mount |
| `excursion_view` | Excursion detail mount |
| `messenger_click` | Telegram / MAX / email |
| `cta_click` | Generic CTA helper |

## Verification steps

1. Run `npm run test:analytics-events` and the isolated browser interception
   check; expect each captured event to be queued or delivered once.
2. Verify account goals only from genuine user activity in Metrika → Goals.
3. Keep the cabinet status external until the owner confirms the configured
   goals appear in reports; never generate a fake production conversion.
