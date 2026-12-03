# HTTP security headers

The production request path is Nginx TLS termination and HTTP-to-HTTPS redirect, followed by the Next.js application. Nginx currently does not set or hide response security headers, so `next.config.ts` is the single source for the application response policy. Keep this policy in one layer to avoid duplicate or conflicting values.

## Active protections

- `Strict-Transport-Security: max-age=31536000` is emitted by the application after HTTPS termination is confirmed. It does not include subdomains or preload.
- `X-Content-Type-Options: nosniff` blocks MIME sniffing.
- `X-Frame-Options: SAMEORIGIN` permits same-origin CMS/preview framing while blocking cross-origin framing.
- `Referrer-Policy: strict-origin-when-cross-origin` limits cross-origin referrer detail.
- `Permissions-Policy` disables camera, microphone, geolocation, and payment capabilities unused by the application.
- `X-Powered-By` is disabled in Next.js.

## CSP observation

`Content-Security-Policy-Report-Only` is intentionally non-enforcing. The policy covers the application, Payload, Yandex Metrika (including its observed iframe at `mc.yandex.ru`), and Yandex Maps origins. Do not convert it to enforcement until browser reports have been reviewed on representative public, CMS, preview, and map flows. Do not add broad wildcard sources to silence reports. The current policy has no report endpoint; use browser developer tools to inspect violations during this observation period.

## Verification

Run `node --import tsx/esm --test tests/http-security-headers.test.ts`, then check representative HTTPS responses for exactly one value per header. Confirm HTTP still redirects to HTTPS, CMS and protected preview load, maps and images load, and inspect CSP report-only violations before changing the policy.
