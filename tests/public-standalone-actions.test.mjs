import test from "node:test";
import assert from "node:assert/strict";
import React, { createElement } from "react";
import "./register-css-module-stub.mjs";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
Object.assign(globalThis, { React });
const { PassportPartnershipEntry } = await import("../components/passport/passport-partnership-entry.tsx");
const { EventRegistrationContext } = await import("../components/events/event-registration-context.tsx");
const { PassportMediaSection } = await import("../components/passport/passport-media.tsx");
const html = (Component, props) => renderToStaticMarkup(createElement(Component, props));
function action(markup, href) {
  const link = [...markup.matchAll(/<a\b[^>]*>/g)].map(([tag]) => tag).find(tag => tag.includes(`href="${href}"`));
  assert(link, href);
  assert.match(link, /class="[^"]*\bsh-button\s+sh-button--secondary\b/);
  assert.doesNotMatch(link, /class="[^"]*\bunderline\b/);
  return link;
}

test("standalone passport and event registration actions retain the actual canonical destinations", () => {
  const entry = html(PassportPartnershipEntry, {});
  const partnerHref = entry.match(/href="([^"]*taskType=partner_program[^"]*)"/)?.[1];
  assert(partnerHref);
  const parsed = new URL(partnerHref.replaceAll("&amp;", "&"), "https://example.invalid");
  assert.equal(parsed.pathname, "/business");
  assert.equal(parsed.searchParams.get("sourceBlock"), "passport-partnership-top");
  assert.equal(parsed.hash, "#business-form");
  action(entry, partnerHref);
  assert.match(entry, /Стать партнёром/u);
  const event = {slug:"fixture-event",title:"Тестовое мероприятие",dateLabel:"10:00",venue:"Museum",address:null,price:null};
  const detail = action(html(EventRegistrationContext, {event}), "/events/fixture-event");
  assert.match(detail, /aria-label="Подробнее о мероприятии: Тестовое мероприятие"/u);
});

test("passport media article and video actions keep external safety and publication filtering", () => {
  const base = {outlet:"Fixture",title:"Fixture press",topic:"passport",status:"published",type:"article"};
  const markup = html(PassportMediaSection, { enabled:true, items:[
    {...base,url:"https://example.com/article"},
    {...base,url:"https://example.com/video",type:"video"},
    {...base,url:"https://example.com/draft",status:"draft"},
  ] });
  for (const href of ["https://example.com/article", "https://example.com/video"]) {
    const tag = action(markup, href);
    assert.match(tag, /target="_blank"/);
    assert.match(tag, /rel="noopener noreferrer"/);
  }
  assert.match(markup, /Читать публикацию/u);
  assert.match(markup, /Смотреть сюжет/u);
  assert.ok(!markup.includes("example.com/draft"));
});

// Server templates require real CMS integration for rendering. These source
// checks guard the narrow class changes; browser QA remains the acceptance gate.
const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
test("standalone action templates use the shared controls without broad link CSS", () => {
  const passport = source("components/passport/passport-experience.tsx");
  assert.match(passport, /<summary className=\{`\$\{onDarkSecondaryAction\}[^`]+`\}>Условия получения печати/u);
  assert.match(passport, /<a className=\{`\$\{onDarkSecondaryAction\}[^`]+`\} href=\{directions\} onClick=\{\(\) => trackAnalyticsEvent\("passport_catalog", \{ cta: "directions" \}\)\} target="_blank" rel="noopener noreferrer">Построить маршрут/u);
  assert.match(passport, /text-baikal underline underline-offset-4" href=\{place.href\}/u);
  const events = source("app/(site)/events/[slug]/page.tsx");
  assert.match(events, /href=\{ticketUrl\} target="_blank" rel="noopener noreferrer" className="sh-button sh-button--secondary/u);
  assert.match(events, /href=\{href\} className="flex min-h-11 items-center underline underline-offset-4"/u);
  const updates = source("components/home/updates-archive.tsx");
  assert.match(updates, /sh-button sh-button--secondary \$\{styles.reset\}/);
  assert.match(updates, /sh-button sh-button--secondary \$\{styles.next\}/);
  const css = source("app/(site)/updates/updates.module.css");
  assert.doesNotMatch(css, /text-decoration\s*:\s*underline/);
  const home = source("components/home/soft-heritage-home.tsx");
  assert.match(home, /className="sh-button sh-button--secondary" href="\/business\?taskType=corporate_event&sourceBlock=home-business#business-form"/);
  assert.doesNotMatch(source("components/home/soft-heritage-home.module.css"), /\.businessLinks a\{[^}]*text-decoration\s*:\s*underline/);
});
test("public SaveControl keeps its native /my#saved direct navigation and scoped secondary action", () => {
  const save = source("components/traveler/save-control.tsx");
  assert.match(save, /<a href="\/my#saved" className=\{\$?/u);
  assert.match(save, /styles\.secondary\} \$\{styles\.myAction\}/u);
  assert.match(save, /aria-pressed=\{saved\}/u);
  assert.match(source("components/traveler/traveler.module.css"), /\.saveControl \.myAction:hover\s*\{[^}]*text-decoration:\s*none/u);
});
