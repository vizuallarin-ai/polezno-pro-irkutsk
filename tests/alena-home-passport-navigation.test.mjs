import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const home = read("../components/home/soft-heritage-home.tsx");
const styles = read("../components/home/soft-heritage-home.module.css");
const topic = read("../components/sections/home-topic-section.tsx");

test("homepage opening keeps one primary action and exposes Passport as the third mobile action", () => {
  const block = home.match(/<div className=\{styles\.heroActions\}>([^]*?)<\/div>/)?.[1];
  assert.ok(block);
  assert.deepEqual([...block.matchAll(/<ActionLink className=\{styles\.(\w+)\} href=(\{primaryHref\}|"\/[^"]+") label="([^"]+)"( variant="secondary")? \/>/g)].map((match) => [match[1], match[2], match[3], Boolean(match[4])]), [
    ["primaryButton", "{primaryHref}", "Выбрать экскурсию", false],
    ["secondaryButton", '"/explore"', "Исследовать город", true],
    ["secondaryButton", '"/passport"', "Паспорт путешественника", true],
  ]);
  assert.equal((block.match(/<ActionLink\b/g) || []).length, 3);
  assert.match(styles, /@media\(max-width:600px\)[^]*?\.heroActions\{display:grid;gap:var\(--space-2\)/);
  assert.match(home, /data-home-section="passport"[^]*?<ActionLink[^>]*href="\/passport"/);
});

test("approved Baikal destinations and trip options render once, under the heading, before existing CMS description", () => {
  const region = topic.match(/<h2 id=\{\x60\$\{id\}-heading\x60\}[^>]*>([^]*?)\{description \? \(/)?.[1];
  assert.ok(region);
  assert.match(region, /\{title\}[^]*?<\/h2>[^]*?\{id === "baikal" && \([^]*?<p className="type-body-sm mt-2">\(Листвянка, Тальцы\)<\/p>/);
  assert.match(region, /<p id="baikal-options-title"[^>]*>Варианты поездки:<\/p>[^]*?<ul aria-labelledby="baikal-options-title"/);
  assert.deepEqual([...region.matchAll(/<li>([^<]+)<\/li>/g)].map((match) => match[1]), [
    "индивидуальная поездка с трансфером (до 3 человек)",
    "сопровождение групп и корпоративных партнеров",
    "составление индивидуального маршрута для вашей самостоятельной поездки",
  ]);
  assert.equal((topic.match(/id="baikal-options-title"/g) || []).length, 1);
  assert.match(topic, /\{description \? \([^]*?\{description\}/);
  assert.match(topic, /\{body \? \([^]*?\{body\}/);
  assert.match(home, /settings\.homeTopics\.baikal\}[^]*?href="\/contact\?intent=baikal&sourceBlock=baikal#lead-form"/);
});
