/** Read-only public HTTP checks using an isolated browser profile; saves are browser local.
 * BASE_URL must be an explicit loopback QA origin, never production.
 * No CMS writes, direct SQL, real form submissions or emails.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = new URL(process.env.BASE_URL || "http://127.0.0.1:3153");
if (
  !["127.0.0.1", "localhost", "[::1]"].includes(base.hostname) ||
  !["http:", "https:"].includes(base.protocol)
)
  throw Error("Loopback only");
const browser = await chromium.launch();
const result = {
  place: false,
  route: "not measured",
  empty: false,
  clear: false,
};
try {
  const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: "block",
    }),
    p = await ctx.newPage();
  await ctx.route("**/*", (route) =>
    new URL(route.request().url()).origin === base.origin
      ? route.continue()
      : route.abort(),
  );
  const catalogRes = await ctx.request.get(
    new URL("/api/public/traveler-catalog", base).href,
  );
  assert.equal(catalogRes.status(), 200);
  const catalog = await catalogRes.json(),
    place = catalog.find((x) => x.kind === "place"),
    walk = catalog.find((x) => x.kind === "route");
  assert.ok(place, "No real published place in this QA dataset");
  const flow = async (item) => {
    const path =
      (item.kind === "place" ? "/places/" : "/map/") +
      encodeURIComponent(item.slug);
    await p.goto(new URL(path, base).href);
    await p
      .getByRole("button", { name: "Сохранить у себя", exact: true })
      .click();
    await p
      .getByRole("button", { name: "Сохранено у меня", exact: true })
      .waitFor();
    await p.locator("[data-traveler-save] a[href='/my']").click();
    await p.getByRole("heading", { level: 1, name: "Мой Иркутск" }).waitFor();
    await p.locator("main a").filter({ hasText: item.title }).first().waitFor();
    await p.reload();
    await p.locator("main a").filter({ hasText: item.title }).first().waitFor();
    assert.ok(
      await p
        .locator("main a")
        .evaluateAll(
          (as, arg) => as.some((a) => a.getAttribute("href") === arg),
          path,
        ),
    );
  };
  await p.goto(new URL("/my", base).href);
  await p.getByRole("heading", { name: "Что хочется увидеть?" }).waitFor();
  result.empty = true;
  await flow(place);
  result.place = true;
  if (walk) {
    await flow(walk);
    result.route = "PASS: real published route";
  } else
    result.route =
      "NOT VERIFIED in live UI: no published route in QA, no CMS fixture created";
  await p.getByRole("button", { name: "Очистить список", exact: true }).click();
  await p.getByRole("button", { name: "Оставить", exact: true }).click();
  await p.getByRole("button", { name: "Очистить список", exact: true }).click();
  await p.getByRole("button", { name: "Да, очистить", exact: true }).click();
  await p.getByRole("heading", { name: "Что хочется увидеть?" }).waitFor();
  result.clear = true;
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
