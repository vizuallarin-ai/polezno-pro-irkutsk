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
  const anonymousCreate = await context.request.post(`${base}/api/places`, { data: {
    title: "Anonymous Places mutation must be denied",
    slug: `anonymous-denied-${Date.now()}`,
    coordinates: { lat: 52.2869, lng: 104.3050 },
  } });
  assert.equal(anonymousCreate.status(), 403, "Anonymous users must not create Places.");
  assert.equal((await context.request.post(`${base}/api/users/login`, { data: { email, password } })).status(), 200);
  const placesResponse = await context.request.get(`${base}/api/places?limit=1`);
  assert.equal(placesResponse.status(), 200, "Owner must be able to read relationship options.");
  const places = await placesResponse.json();
  assert.ok(Array.isArray(places.docs));
  const marker = `Browser QA place ${Date.now()}`;
  const createdPlaceResponse = await context.request.post(`${base}/api/places`, { data: {
    title: marker,
    slug: `browser-qa-place-${Date.now()}`,
    category: "sight",
    coordinates: { lat: 52.2869, lng: 104.3050 },
    description: "Disposable CMS browser acceptance record.",
  } });
  assert.equal(createdPlaceResponse.status(), 201, "Owner must be able to create a standalone Place.");
  const createdPlaceBody = await createdPlaceResponse.json();
  const createdPlaceId = createdPlaceBody.doc?.id ?? createdPlaceBody.id;
  assert.ok(createdPlaceId, "The created Place must have a persisted ID.");
  assert.equal((await context.request.patch(`${base}/api/places/${createdPlaceId}`, {
    data: { description: "Updated by the Owner in isolated browser acceptance." },
  })).status(), 200, "Owner must be able to update a standalone Place.");
  const persistedPlace = await context.request.get(`${base}/api/places/${createdPlaceId}`);
  assert.equal(persistedPlace.status(), 200);
  assert.equal((await persistedPlace.json()).description, "Updated by the Owner in isolated browser acceptance.");
  await page.goto(base, { waitUntil: "domcontentloaded" });
  assert.equal((await page.locator("body").innerText()).includes(marker), false,
    "A newly created Place must remain unpublished until the Owner selects it on the homepage.");

  await page.goto(`${base}/admin/collections/passport-pages/2`, { waitUntil: "domcontentloaded" });
  await page.getByText("Места и достопримечательности", { exact: true }).waitFor({ state: "visible" });
  await page.locator("#field-places").waitFor({ state: "visible" });
  await page.locator("#field-routes").waitFor({ state: "visible" });
  await page.locator("#field-heroImage").waitFor({ state: "visible" });
  assert.equal(await page.locator("#field-places label").innerText(), "Места и достопримечательности");
  assert.equal(await page.locator("#field-routes label").innerText(), "Маршруты");
  console.log(`OWNER_CMS_PLACES_CRUD_PASS count=${places.docs.length} persisted=${createdPlaceId} anonymousMutation=denied unselectedPlace=not-public adminRelationshipFields=visible`);
  if (places.docs.length === 0) console.log("OWNER_CMS_RELATION_SAVE_NOT_VERIFIED no existing Place documents in the disposable database");
} finally {
  await browser.close();
}
