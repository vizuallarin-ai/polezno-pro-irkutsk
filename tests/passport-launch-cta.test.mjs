import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const view = readFileSync(new URL("../components/passport/passport-experience.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/design-system/soft-heritage.css", import.meta.url), "utf8");
const map = readFileSync(new URL("../app/(site)/map/page.tsx", import.meta.url), "utf8");
const routeCatalog = readFileSync(new URL("../components/routes/routes-page-client.tsx", import.meta.url), "utf8");
const experiences = readFileSync(new URL("../lib/data/experiences.ts", import.meta.url), "utf8");

test("passport opening gives buyers and stamp collectors direct anchors without adding mobile actions", () => {
  const heroActions = view.match(/<div className="passport-hero-actions[^\"]*">([^]*?)<\/div>/)?.[1];
  assert.ok(heroActions);
  assert.deepEqual([...heroActions.matchAll(/<a href="(#[a-z]+)" className="(sh-button sh-button--(?:primary|secondary))">([^<]+)<\/a>/g)].map(match => match.slice(1)), [
    ["#buy", "sh-button sh-button--primary", "Где купить паспорт"],
    ["#partners", "sh-button sh-button--secondary", "Где поставить печать"],
  ]);
  assert.equal((heroActions.match(/<a\b/g) || []).length, 2);
  assert.match(view, /<nav aria-label="Разделы паспорта"[^]*?href="#versions">Выбрать паспорт<\/a>/);
  assert.match(view, /<section id="versions"/);
  assert.match(view, /<section id="partners"/);
  assert.match(view, /<section id="buy"/);
  assert.match(css, /\.passport-hero-actions\s*\{ flex-direction: column; gap: \.75rem; \}/);
});

test("buy anchor preserves existing adult-only enquiry and prelaunch child state", () => {
  assert.match(view, /`\/contact\?intent=passport&passport=\$\{version\}&sourceBlock=\$\{preview \? "passport-preview" : "passport"\}#lead-form`/);
  assert.match(view, /version === "adult" && <Link href=\{contact\} className=\{primaryAction\}>Узнать, как приобрести паспорт/);
  assert.match(view, /version === "child" \? "Детский паспорт готовится к выпуску\./);
});

test("edition places keep linked titles as shared secondary buttons while non-public details remain plain text", () => {
  assert.match(view, /const secondaryAction = "sh-button sh-button--secondary";/);
  const editionRow = view.match(/data-edition-place-id=\{place\.id\}>([^]*?)<\/li>/)?.[1];
  assert.ok(editionRow);
  assert.match(editionRow, /place\.href \? <Link className=\{`\$\{secondaryAction\} self-start`\} href=\{place\.href\}>\{place\.title\}<\/Link> : <p[^>]*>\{place\.title\}<\/p>/);
  assert.match(editionRow, /place\.address && <p[^>]*>\{place\.address\}<\/p>/);
  assert.doesNotMatch(editionRow, /underline/);
});

test("passport self-guided discovery goes to the existing canonical route filter", () => {
  assert.match(view, /<Link href="\/map\?filter=self-guided" className=\{primaryAction\}>Готовые маршруты/);
  assert.match(experiences, /\{ id: "self-guided", label: "Самостоятельно" \}/);
  assert.match(experiences, /filterId === "self-guided"\) \{\s*return items\.filter\(\(item\) => item\.isSelfGuided\)/);
  assert.match(map, /filterParam=\{filterParam\}/);
  assert.match(routeCatalog, /filterParam && isExperienceFilterId\(filterParam\) \? filterParam : "all"/);
});
