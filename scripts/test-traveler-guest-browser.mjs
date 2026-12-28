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
  const writes = [], foreign = [];
  await ctx.route("**/*", (route) => {
    const req = route.request(), url = new URL(req.url());
    if(url.origin !== base.origin){ foreign.push(url.origin);return route.abort(); }
    if(!["GET","HEAD"].includes(req.method())){ writes.push([req.method(),url.pathname]);return route.abort(); }
    return route.continue();
  });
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
    await p.locator("[data-traveler-save] a[href='/my#saved']").click();
    await p.getByRole("heading", { level: 1, name: "Мой Иркутск" }).waitFor();
    await p.locator("#saved a").filter({ hasText: item.title }).first().waitFor();
    await p.reload();
    await p.locator("#saved a").filter({ hasText: item.title }).first().waitFor();
    assert.ok(
      await p
        .locator("#saved a")
        .evaluateAll(
          (as, arg) => as.some((a) => a.getAttribute("href") === arg),
          path,
        ),
    );
  };
  await p.goto(new URL("/my", base).href);
  await p.getByRole("heading", { level: 1, name: "Мой Иркутск" }).waitFor();
  await p.locator('#current').waitFor({state:"visible"});
  assert.equal(await p.locator('#saved').isVisible(),false);
  const initialCurrent = await p.locator("[data-traveler-current] [data-fresh-key]").evaluateAll(cards=>cards.map(c=>({key:c.dataset.freshKey,kind:c.dataset.cardKind,dates:[...c.querySelectorAll("time")].map(t=>t.dateTime),hrefs:[...c.querySelectorAll("[data-card-action]")].map(a=>a.getAttribute("href"))})));
  assert(initialCurrent.length<=8);
  const sectionNav = p.getByRole("navigation", {name:"Разделы Моего Иркутска"});
  for(const [name,anchor] of [["Актуальное","#current"],["Карта и места","#city"],["Сохранённое","#saved"]]){
    const link=sectionNav.getByRole("link",{name,exact:true});
    assert.equal(await link.getAttribute("href"),anchor);
    await link.click();
    await p.waitForFunction(hash=>window.location.hash===hash,anchor);
    await p.locator(anchor).waitFor({state:"visible"});
    assert.equal(await link.getAttribute("aria-current"),"location");
  }
  assert.equal(await p.locator('#current').isVisible(),false);
  await p.goBack();
  await p.locator('#city').waitFor({state:"visible"});
  await p.goForward();
  await p.locator('#saved').waitFor({state:"visible"});
  assert.equal(await p.locator('#city a[href="/discover/guest#places"]').count(),1);
  assert.equal(await p.locator('#city a[href="/map?filter=self-guided"]').count(),1);
  assert.equal(await p.locator('#current a[href="/updates"]').count(),1);
  for (const width of [1440,1300,390,320]) {
    await p.setViewportSize({width,height:900});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert(await sectionNav.locator("a").evaluateAll(as=>as.every(a=>a.getBoundingClientRect().height>=44)));
  }
  // Compare with the existing public homepage feed whenever the owner has it enabled.
  await p.goto(new URL("/",base).href);
  if(await p.locator("[data-home-freshness]").count()){
    const homeCurrent=await p.locator("[data-home-freshness] [data-fresh-key]").evaluateAll(cards=>cards.map(c=>({key:c.dataset.freshKey,kind:c.dataset.cardKind,dates:[...c.querySelectorAll("time")].map(t=>t.dateTime),hrefs:[...c.querySelectorAll("[data-card-action]")].map(a=>a.getAttribute("href"))})));
    assert.deepEqual(initialCurrent,homeCurrent);
    result.sharedCurrent=true;
  }
  await p.goto(new URL("/my#saved",base).href);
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
  assert.deepEqual(writes,[]);assert.deepEqual(foreign,[]);
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
