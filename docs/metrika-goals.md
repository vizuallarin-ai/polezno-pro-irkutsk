# Yandex Metrika goals — cabinet setup

**Code status:** READY (`lib/analytics-events.ts`)  
**Cabinet status:** EXTERNAL VERIFICATION PENDING until events appear in reports

Metrika starts after explicit consent in the public footer. Page hits are sent
manually on route changes. They use the page path and allowlisted campaign codes
from UTM, plus the referring origin. Form fields, arbitrary query parameters,
automatic link tracking and session replay are excluded. The footer allows
visitors to withdraw consent. The in-memory queue is bounded and flushes once
after initialization.

Use the existing counter via `NEXT_PUBLIC_YANDEX_METRIKA_ID`. Verify with the
provider script intercepted in V3. Send no synthetic leads to the real counter.

For Yandex Webmaster, set `YANDEX_WEBMASTER_VERIFICATION` to the code issued
for the existing site, confirm ownership in Webmaster, and submit its sitemap.
[Verification instructions](https://yandex.com/support/webmaster/en/service/rights.html)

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
| `phone_click` | Phone link |
| `messenger_click` | Telegram, MAX or WhatsApp |
| `email_click` | Email link in contact actions |
| `passport_version` | Adult or child version changed |
| `passport_catalog` | List or map selection, stamp conditions or directions |
| `baikal_interest` | Followed a link from the Baikal section |
| `cta_click` | Generic CTA helper |

## Verification steps

1. Run `npm run test:analytics-events` and the isolated browser interception
   check; expect each captured event to be queued or delivered once.
2. Verify account goals only from genuine user activity in Metrika → Goals.
3. Keep the cabinet status external until the owner confirms the configured
   goals appear in reports; never generate a fake production conversion.
