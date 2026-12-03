import assert from "node:assert/strict";
import test from "node:test";

const configModule = await import("../next.config.js");
const nextConfig = configModule.default;
const headerRules = await nextConfig.headers?.();
const appHeaders = headerRules?.find((rule) => rule.source === "/:path*")?.headers;
const headerMap = new Map(appHeaders?.map(({ key, value }) => [key.toLowerCase(), value]));

test("global responses use the approved baseline security headers", () => {
  assert.equal(nextConfig.poweredByHeader, false);
  assert.equal(headerMap.get("strict-transport-security"), "max-age=31536000");
  assert.equal(headerMap.get("x-content-type-options"), "nosniff");
  assert.equal(headerMap.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(headerMap.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(
    headerMap.get("permissions-policy"),
    "camera=(), microphone=(), geolocation=(), payment=()"
  );
});

test("CSP remains report-only and permits only required first-party and Yandex origins", () => {
  const csp = headerMap.get("content-security-policy-report-only");
  assert.ok(csp);
  assert.equal(headerMap.has("content-security-policy"), false);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.match(csp, /frame-src 'self' https:\/\/mc\.yandex\.ru/);
  assert.match(csp, /https:\/\/mc\.yandex\.ru/);
  assert.match(csp, /https:\/\/api-maps\.yandex\.ru/);
  assert.doesNotMatch(csp, /\*\.yandex|https:\/\/\*/);
});
