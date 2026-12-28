import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { partnerDetailHref, selectPublishedPartner, shortStampTitles } from "../lib/passport-partner-presentation";
import { projectPublishedPartner } from "../lib/partner-public-projection";

test("canonical numeric detail selects only the same published DTO", () => {
  const valid = projectPublishedPartner({ id: 12, status: "published", name: "Партнёр", privateNote: "private" }, new Map())!;
  assert.equal(partnerDetailHref("12"), "/passport/partners/12");
  for (const id of ["", "0", "012", "-12", "12e1", "12/7", "9007199254740992", "demo"]) assert.equal(partnerDetailHref(id), null);
  assert.equal(selectPublishedPartner([valid], "12"), valid);
  assert.equal(selectPublishedPartner([valid], "13"), null);
  assert.equal(selectPublishedPartner([{...valid, status: "draft"}], "12"), null);
  assert.equal(selectPublishedPartner([{...valid, demo: true}], "12"), null);
  assert.equal(selectPublishedPartner([valid, valid], "12"), null);
  assert.equal(projectPublishedPartner({ id: 12, status: "draft", name: "Скрытый" }, new Map()), null);
  assert.equal("privateNote" in valid, false);
});
test("explicit stamp title lines are preserved; unstructured content stays in detail", () => {
  const conditions = [
    "Полезно.про.иркутск\nИРКУТСК\nУсловия получения печатей уточняйте у Алёны.",
    "Печать «Ареал»\nУсловия получения печати уточняйте перед посещением.",
    "Печать Дома Волконских\nУсловия получения печати уточняйте перед посещением.",
    "Печать Дома Трубецких\nУсловия получения печати уточняйте перед посещением.",
    "Печать Дома архитектора\nУсловия получения печати уточняйте перед посещением.",
  ];
  assert.deepEqual(conditions.map(shortStampTitles), [
    ["Полезно.про.иркутск", "ИРКУТСК"], ["Печать «Ареал»"], ["Печать Дома Волконских"],
    ["Печать Дома Трубецких"], ["Печать Дома архитектора"],
  ]);
  assert.equal(conditions.flatMap(shortStampTitles).length, 6);
  assert.deepEqual(shortStampTitles("Произвольное описание условий"), []);
  assert.deepEqual(shortStampTitles("Условия получения печати уточняются"), []);
});
test("detail and compact card retain catalog anchor, original details, route and safe public source", () => {
  const card = readFileSync("components/passport/passport-partner-card.tsx", "utf8");
  const page = readFileSync("app/(partner-detail)/passport/partners/[id]/page.tsx", "utf8");
  assert.match(page, /getPublishedPassportData\(\)/);
  assert.match(page, /selectPublishedPartner\(data\.partners, id\)/);
  assert.match(page, /if \(!partner\) notFound\(\)/);
  assert.match(page, /passport#stamp-/);
  assert.match(card, /id=\{`stamp-/);
  assert.match(card, /preview \|\| p\.demo \|\| p\.status !== "published"/);
  for (const field of ["description", "stampConditions", "benefits", "benefitConditions", "openingHours", "routeHref", "routeTitle"]) assert.ok(card.includes("p."+field));
  assert.match(card, /NavigatorIconLinks/);
});

test("partner detail alone uses established non-streamed public group to allow true HTTP 404", () => {
  const layout = readFileSync("app/(partner-detail)/layout.tsx", "utf8");
  const missing = readFileSync("app/(partner-detail)/not-found.tsx", "utf8");
  assert.match(layout, /export \{ default, generateMetadata, viewport \} from "@\/app\/\(site\)\/layout"/);
  assert.match(missing, /export \{ default, metadata \} from "@\/app\/\(site\)\/not-found"/);
  for (const path of ["app/(partner-detail)/loading.tsx", "app/(partner-detail)/passport/loading.tsx", "app/(partner-detail)/passport/partners/loading.tsx", "app/(partner-detail)/passport/partners/[id]/loading.tsx", "app/(site)/passport/partners/[id]/page.tsx"]) assert.equal(existsSync(path), false, path);
  assert.equal(existsSync("app/(site)/loading.tsx"), true, "unrelated site loading stays intact");
});
