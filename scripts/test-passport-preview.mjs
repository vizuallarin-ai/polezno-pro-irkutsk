import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.PREVIEW_BASE_URL || "http://localhost:3334";
const target = new URL(base);
if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) throw new Error("Preview tests are local only.");
const email = process.env.PREVIEW_ADMIN_EMAIL;
const password = process.env.PREVIEW_ADMIN_PASSWORD;
if (!email?.endsWith("@example.test") || !password) throw new Error("Set local preview credentials.");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
try {
  await page.goto(`${base}/passport-preview`, { waitUntil: "domcontentloaded" });
  await page.waitForURL("**/admin/login**");
  for (const endpoint of ["passport-pages", "passport-categories", "partners"]) {
    assert.equal((await context.request.get(`${base}/api/${endpoint}`)).status(), 403);
  }
  assert.equal((await context.request.post(`${base}/api/users/login`, { data: { email, password } })).status(), 200);
  const response = await page.goto(`${base}/passport-preview`, { waitUntil: "domcontentloaded" });
  assert.match(response.headers()["cache-control"], /no-store/);
  await page.getByRole("button", { name: "Детский паспорт", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Детский паспорт", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Демонстрация", exact: true }).click();
  assert.equal(await page.locator("#partners article").count(), 3);
  await page.locator("#partners select").first().selectOption("child");
  await page.getByLabel("Категория").selectOption("museums");
  assert.equal(await page.locator("#partners article").count(), 1);
  await page.getByLabel("Поиск по названию или адресу").fill("несуществующий");
  assert.equal(await page.getByText("По этим условиям ничего не найдено").count(), 1);
  await page.getByRole("button", { name: "Сбросить фильтры" }).click();
  assert.equal(await page.locator("#partners article").count(), 3);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth, broken: [...document.images].filter((image) => image.complete && !image.naturalWidth).length }));
    assert.equal(size.scroll, size.inner);
    assert.equal(size.broken, 0);
  }
  assert.deepEqual(errors, []);
  console.log("PASSPORT_PREVIEW_E2E_PASS");
} finally {
  await browser.close();
}
