import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const publicFiles = [
  "components/home/soft-heritage-home.tsx",
  "components/passport/passport-experience.tsx",
  "components/passport/passport-gallery.tsx",
  "app/(partner-detail)/passport/partners/page.tsx",
  "app/(partner-detail)/passport/partners/[id]/page.tsx",
  "app/(site)/discover/[audience]/page.tsx",
  "app/(site)/passport/page.tsx",
  "app/(site)/press/page.tsx",
  "components/places/place-detail.tsx",
  "components/routes/r1-interactive-atlas.tsx",
  "lib/passport-gallery.ts",
  "lib/passport-partnership.ts",
];

test("explicit project-owned public labels use capitalised case forms", () => {
  for (const file of publicFiles) assert.doesNotMatch(source(file), /паспорт[а-яё]*/u, file);
  const experience = source("components/passport/passport-experience.tsx");
  for (const copy of ["Где купить Паспорт", "Выбрать Паспорт", "Разделы Паспорта", "Версия Паспорта", "Взрослый Паспорт", "Детский Паспорт", "Познакомиться с Паспортом", "В Паспорте", "Как получить Паспорт"]) assert.ok(experience.includes(copy), copy);
  assert.match(source("components/passport/passport-gallery.tsx"), /aria-label="Изображение Паспорта в полном размере"/);
  assert.match(source("components/routes/r1-interactive-atlas.tsx"), /печать в Паспорт/);
  assert.match(source("app/(partner-detail)/passport/partners/page.tsx"), /Партнёры Паспорта путешественника/);
});

test("contact copy changes display labels, not generated request text", () => {
  const contact = source("app/(site)/contact/page.tsx");
  assert.match(contact, /Узнать о приобретении Паспорта/);
  assert.match(contact, /Спросить о Паспорте/);
  assert.equal((contact.match(/\$\{versionLabel\} Паспорте/g) ?? []).length, 2);
  const message = contact.split("\n").find(line => line.includes("defaultMessage={sourceBlock"));
  assert.ok(message);
  assert.equal((message.match(/паспорте путешественника/g) ?? []).length, 2);
  assert.doesNotMatch(message, /Паспорте/);
});

test("search aliases and stable technical identifiers are not case-transformed", () => {
  const search = source("lib/search/catalog.ts");
  assert.match(search, /partner: "Партнёр Паспорта"/);
  assert.match(search, /compactSection\("passport", "passport", "паспорт путешественника"\)/);
  assert.match(search, /штамп отметка паспорта/);
  const experience = source("components/passport/passport-experience.tsx");
  assert.match(experience, /intent=passport&passport=\$\{version\}/);
  assert.match(experience, /href="#versions"/);
  assert.match(source("app/(partner-detail)/passport/partners/page.tsx"), /href="\/passport#partners"/);
});

test("CMS author content and existing source projections remain direct bindings", () => {
  const experience = source("components/passport/passport-experience.tsx");
  assert.match(experience, /formattedData\.project\.summary \|\|/);
  assert.match(experience, /formattedData\.project\.description \|\|/);
  assert.match(experience, /\{selected\.summary\}/);
  assert.match(experience, /\{selected\.description\}/);
  assert.match(experience, /selected\.title \|\|/);
  assert.match(experience, /selected\.rules \|\|/);
  assert.match(experience, /selected\.purchaseText/);
  assert.match(source("app/(partner-detail)/passport/partners/[id]/page.tsx"), /description: partner\.description \|\|/);
  assert.match(source("lib/passport-gallery.ts"), /typeof image\.alt ===?\s*"string"|typeof image\.alt===?"string"/);
});
