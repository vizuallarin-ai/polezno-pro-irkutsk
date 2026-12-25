import { FRESHNESS_MARKERS } from "@/payload/migrations/20261225_140000_portal_freshness";
import test from "node:test";
import { strict as assert } from "node:assert";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ManagedHeadingsProvider, ManagedText } from "@/components/cms/managed-text";
import { normalizeHeading, normalizeHeadingOverrides, visibleHeadingText, PUBLIC_HEADING_DEFAULTS, headingByDefault } from "@/lib/public-headings";
import { PUBLIC_HEADINGS } from "@/lib/public-headings-registry";
import { pageTitle } from "@/lib/seo/title";
import { headingMigrationFields } from "@/payload/migrations/20261224_130000_public_headings";

Object.assign(globalThis, {React});
test("registry has unique short database-safe fields and exactly the frozen schema",()=>{
  const keys=PUBLIC_HEADINGS.map(d=>d.key);
  assert.equal(new Set(keys).size,keys.length);
  assert.ok(keys.every(k=>/^[a-z0-9_]+$/.test(k)&&k.length+8<=63));
  assert.deepEqual([...keys].sort(),[...headingMigrationFields,...FRESHNESS_MARKERS.columns.filter(([table])=>table==="public_headings").map(([,column])=>column)].sort());
  assert.deepEqual(Object.fromEntries(PUBLIC_HEADINGS.map(d=>[d.key,d.default])),PUBLIC_HEADING_DEFAULTS);
  assert.equal(headingByDefault("homeScenario","heading","Пойти на экскурсию"),"home_scenario_01_title");
});
test("reviewed defaults unchanged, clear returns default and unknown keys do not leave the server",()=>{
  assert.equal(visibleHeadingText({},"home_hero_title"),"Здесь про любовь к\u00a0Иркутску");
  assert.equal(visibleHeadingText({home_hero_title:" "},"home_hero_title"),"Здесь про любовь к\u00a0Иркутску");
  assert.deepEqual(normalizeHeadingOverrides({home_hero_title:"Первый\r\nв Иркутске",seo:"unchanged",slug:"unchanged",home_hero_subtitle:PUBLIC_HEADINGS.find(d=>d.key==="home_hero_subtitle")!.default}),{home_hero_title:"Первый\nв Иркутске"});
});
test("Enter survives public server HTML, Russian typography is applied per line, SEO stays one line",()=>{
  assert.equal(normalizeHeading("Первый\r\nв Иркутске"),"Первый\nв Иркутске");
  const values=normalizeHeadingOverrides({home_hero_title:"Первый\r\nв Иркутске"});
  const html=renderToStaticMarkup(createElement(ManagedHeadingsProvider,{values},createElement("h1",null,createElement(ManagedText,{field:"home_hero_title"}))));
  assert.match(html,/data-content-key="home_hero_title">Первый\nв\u00a0Иркутске<\/span>/u);
  assert.equal(pageTitle(undefined,"Первый\r\nв Иркутске"),"Первый в Иркутске");
  assert.equal(pageTitle("Ручной SEO","Первый\nв Иркутске"),"Ручной SEO");
});
test("plain display copy cannot introduce HTML markup",()=>{
  const html=renderToStaticMarkup(createElement(ManagedHeadingsProvider,{values:{home_hero_title:"<script>alert(1)</script>"}},createElement(ManagedText,{field:"home_hero_title"})));
  assert.ok(html.includes("&lt;script&gt;"));assert.ok(!html.includes("<script>"));
});
