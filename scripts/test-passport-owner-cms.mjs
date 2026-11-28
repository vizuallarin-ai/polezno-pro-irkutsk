import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PREVIEW_BASE_URL || "http://localhost:3334";
const target = new URL(base);
if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) throw new Error("Owner CMS E2E is restricted to localhost.");
const email = process.env.PREVIEW_ADMIN_EMAIL;
const password = process.env.PREVIEW_ADMIN_PASSWORD;
if (!email?.endsWith("@example.test") || !password) throw new Error("Set local @example.test preview credentials.");

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
try {
  assert.equal((await context.request.get(`${base}/api/places?limit=1`)).status(), 403, "Anonymous users must not read Places.");
  assert.equal((await context.request.post(`${base}/api/users/login`, { data: { email, password } })).status(), 200);
  const placesResponse = await context.request.get(`${base}/api/places?limit=1`);
  assert.equal(placesResponse.status(), 200, "Owner must be able to read relationship options.");
  const places = await placesResponse.json();
  assert.ok(Array.isArray(places.docs));
  assert.equal((await context.request.post(`${base}/api/places`, { data: { title: "Not allowed", slug: "not-allowed" } })).status(), 403, "Owner must not gain Places mutation rights.");

  await page.goto(`${base}/admin/collections/passport-pages/2`, { waitUntil: "domcontentloaded" });
  await page.getByText("Места и достопримечательности", { exact: true }).waitFor({ state: "visible" });
  await page.locator("#field-places").waitFor({ state: "visible" });
  await page.locator("#field-routes").waitFor({ state: "visible" });
  await page.locator("#field-heroImage").waitFor({ state: "visible" });
  assert.equal(await page.locator("#field-places label").innerText(), "Места и достопримечательности");
  assert.equal(await page.locator("#field-routes label").innerText(), "Маршруты");
  console.log(`OWNER_CMS_PLACES_READ_PASS count=${places.docs.length} mutation=denied adminRelationshipFields=visible`);
  if (places.docs.length === 0) console.log("OWNER_CMS_RELATION_SAVE_NOT_VERIFIED no existing Place documents in the disposable database");
} finally {
  await browser.close();
}
