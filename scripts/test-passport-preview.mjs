import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const base = process.env.PREVIEW_BASE_URL || "http://localhost:3334";
const target = new URL(base);
if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) throw new Error("Preview tests are local only.");
const email = process.env.PREVIEW_ADMIN_EMAIL;
const password = process.env.PREVIEW_ADMIN_PASSWORD;
if (!email?.endsWith("@example.test") || !password) throw new Error("Set local preview credentials.");
const screenshotDir = process.env.PASSPORT_SCREENSHOT_DIR;
if (screenshotDir) fs.mkdirSync(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
async function waitForImages(page) {
  return page.evaluate(async () => {
    const images = [...document.images];
    for (const image of images) image.loading = "eager";
    await Promise.all(images.map((image) => Promise.race([
      image.decode().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 8000)),
    ])));
    return images.filter((image) => !image.complete || image.naturalWidth === 0).map((image) => image.currentSrc || image.src);
  });
}
async function captureFullPage(page, filename) {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(screenshotDir, filename), fullPage: true });
}
try {
  await page.goto(`${base}/passport-preview`, { waitUntil: "domcontentloaded" });
  await page.waitForURL("**/admin/login**");
  for (const endpoint of ["passport-pages", "passport-categories", "partners"]) {
    assert.equal((await context.request.get(`${base}/api/${endpoint}`)).status(), 403);
  }
  assert.equal((await context.request.get(`${base}/api/places?limit=1`)).status(), 403);
  assert.equal((await context.request.post(`${base}/api/users/login`, { data: { email, password } })).status(), 200);
  const placesResponse = await context.request.get(`${base}/api/places?limit=1`);
  assert.equal(placesResponse.status(), 200, "Owner must be able to resolve existing Places in CMS relationships.");
  const placesBody = await placesResponse.json();
  assert.ok(Array.isArray(placesBody.docs));
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  const homeHero = page.locator("main img").first();
  await homeHero.waitFor({ state: "visible" });
  assert.match(await homeHero.getAttribute("alt"), /Набережная Ангары/);
  assert.ok(await page.locator('a[href*="commons.wikimedia.org/wiki/File"]').count());
  assert.ok(await page.locator('a[href*="creativecommons.org/licenses/by/4.0"]').count());
  assert.equal(await page.getByText(/оптимизировано для сайта \(ресайз, WebP\)/).count(), 0);
  assert.deepEqual(await waitForImages(page), [], "Home page contains images that failed to load.");
  if (screenshotDir) await captureFullPage(page, "phase-b1-home-city-hero.png");
  await page.goto(`${base}/explore/photos/commons-irkutsk-wooden-windows`, { waitUntil: "domcontentloaded" });
  assert.ok(await page.locator('a[href*="commons.wikimedia.org/wiki/File"]').count());
  assert.ok(await page.locator('a[href*="creativecommons.org/licenses/by/4.0"]').count());
  assert.equal(await page.getByText(/оптимизировано для сайта \(ресайз, WebP\)/).count(), 0);
  const excursionSlugs = [
    "irkutskaya-neklassika-chast-1", "irkutskaya-neklassika-chast-2", "marsh-brosok",
    "sekrety-karla-marksa-ot-sada-da-sada", "progulka-po-neirkutsku",
    "vse-i-srazu-avtomobilnaya-ekskursiya", "put-k-bajkalu-art-ekskursiya",
    "sketchi-goroda-i", "veloekskursiya-po-irkutsku",
  ];
  for (const slug of excursionSlugs) {
    await page.goto(`${base}/excursions/${slug}`, { waitUntil: "domcontentloaded" });
    const cover = page.locator("main img").first();
    await cover.evaluate((image) => image.decode().catch(() => undefined));
    assert.ok(await cover.evaluate((image) => image.complete && image.naturalWidth > 0), `Excursion cover must load: ${slug}`);
    assert.ok(await cover.getAttribute("alt"), `Excursion cover needs alt text: ${slug}`);
  }
  await page.goto(`${base}/explore/photos`, { waitUntil: "domcontentloaded" });
  await page.locator("main img").nth(17).waitFor({ state: "attached" });
  const photoCatalog = await page.locator("main img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    return images.map((image) => ({ alt: image.alt, src: image.currentSrc, loaded: image.complete && image.naturalWidth > 0 }));
  });
  assert.equal(photoCatalog.length, 18);
  assert.ok(photoCatalog.every((photo) => photo.loaded), "All public photo catalog thumbnails must load.");
  assert.ok(photoCatalog.every((photo) => photo.alt), "All public photo catalog images must have alt text.");
  assert.equal(photoCatalog.filter((photo) => photo.src.includes("irkutsk-")).length, 9);
  const response = await page.goto(`${base}/passport-preview`, { waitUntil: "domcontentloaded" });
  assert.match(response.headers()["cache-control"], /no-store/);
  assert.match(await page.locator("main img").first().getAttribute("alt"), /Набережная Ангары/);
  assert.deepEqual(await waitForImages(page), [], "Passport preview contains images that failed to load.");
  const adultButton = page.getByRole("button", { name: "Взрослый паспорт", exact: true });
  const childButton = page.getByRole("button", { name: "Детский паспорт", exact: true });
  assert.equal(await adultButton.getAttribute("aria-pressed"), "true");
  if (screenshotDir) {
    await captureFullPage(page, "phase-b1-passport-desktop.png");
    await captureFullPage(page, "phase-b1-adult-passport.png");
  }
  await adultButton.focus();
  await page.keyboard.press("Tab");
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ""), /Детский паспорт/);
  await page.keyboard.press("Enter");
  assert.equal(await childButton.getAttribute("aria-pressed"), "true", "Keyboard activation switches to the child version.");
  if (screenshotDir) await captureFullPage(page, "phase-b1-child-passport.png");
  await childButton.focus();
  await page.keyboard.press("Shift+Tab");
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ""), /Взрослый паспорт/);
  await page.keyboard.press("Space");
  assert.equal(await adultButton.getAttribute("aria-pressed"), "true", "Space activates the adult version by keyboard.");

  const storyLink = page.getByRole("link", { name: "Открыть черновик в CMS", exact: true });
  if (await storyLink.count()) {
    await storyLink.click();
    await page.waitForURL("**/admin/collections/articles/**");
    assert.equal(await page.getByText("Демонстрационная история", { exact: true }).count(), 1);
    await page.goto(`${base}/passport-preview`, { waitUntil: "domcontentloaded" });
  }

  await page.getByRole("link", { name: "Написать о паспорте" }).click();
  await page.waitForURL("**/contact?intent=passport**");
  assert.match(await page.locator("h1").innerText(), /приобретении паспорта/);
  assert.match(await page.locator("textarea").first().inputValue(), /паспорте путешественника: цена, наличие и как приобрести/);
  await page.goto(`${base}/passport-preview`, { waitUntil: "domcontentloaded" });

  await page.getByRole("link", { name: "Обсудить сотрудничество" }).click();
  await page.waitForURL("**/business?taskType=partner_program**");
  assert.equal(await page.getByLabel(/Тип задачи/).inputValue(), "partner_program");
  assert.match(await page.locator("#business-form textarea").inputValue(), /Паспорт путешественника/);
  await page.goto(`${base}/passport-preview`, { waitUntil: "domcontentloaded" });

  await page.getByRole("button", { name: "Демонстрация", exact: true }).click();
  assert.equal(await page.locator("#partners article").count(), 3);
  if (screenshotDir) await captureFullPage(page, "phase-b1-demo-partners.png");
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
    if (screenshotDir && width === 390) await captureFullPage(page, "phase-b1-passport-mobile.png");
  }
  assert.deepEqual(errors, []);
  console.log("PASSPORT_PREVIEW_E2E_PASS");
} finally {
  await browser.close();
}
