import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Stub only CSS modules for Node SSR; render the actual Footer and its links.
const css = registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith(".module.css")) {
      return { format: "module", source: "export default {}", shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
Object.assign(globalThis, { React });
let Footer;
try {
  ({ Footer } = await import("../components/layout/footer.tsx"));
} finally {
  css.deregister();
}

const render = (contact) => renderToStaticMarkup(createElement(Footer, {
  contact, primaryLinks: [], moreLinks: [],
}));
const section = (html, id) => html.match(new RegExp(`<section[^>]*aria-labelledby="${id}"[^>]*>[\\s\\S]*?</section>`))?.[0] ?? "";
const brands = (html) => Array.from(html.matchAll(/data-social-brand="([^"]+)"/g), (match) => match[1]);

const all = {
  phone: "+7 (900) 123-45-67", email: "test@example.invalid",
  telegram: "https://t.me/test", max: "https://max.ru/test",
  instagram: "https://www.instagram.com/test/", whatsapp: "https://wa.me/123",
  vk: "https://vk.com/test",
};

test("footer has one ordered messenger row; phone, form, email and legal links are preserved", () => {
  const html = render(all);
  const direct = section(html, "footer-contact-title");
  const social = section(html, "footer-channels-title");
  assert.deepEqual(brands(direct), []);
  assert.deepEqual(brands(social), ["telegram", "max", "instagram", "whatsapp"]);
  assert.deepEqual(brands(html), ["telegram", "max", "instagram", "whatsapp"]);
  for (const href of ["tel:+79001234567", "/contact#lead-form", "mailto:test@example.invalid"]) {
    assert.ok(direct.includes(`href="${href}"`), href);
  }
  for (const href of [all.telegram, all.max, all.instagram, all.whatsapp, all.vk]) {
    assert.ok(social.includes(`href="${href}"`), href);
  }
  assert.match(social, /aria-label="Написать в WhatsApp"/u);
  assert.match(social, /Instagram принадлежит компании Meta/u);
  assert.match(html, /href="\/privacy"/);
});

test("footer shows WhatsApp alone, omits unsafe/empty channels and retains VK-only links", () => {
  const waOnly = render({ whatsapp: all.whatsapp });
  assert.deepEqual(brands(section(waOnly, "footer-channels-title")), ["whatsapp"]);
  assert.equal(brands(section(waOnly, "footer-contact-title")).length, 0);
  assert.ok(!waOnly.includes("Instagram принадлежит компании Meta"));
  for (const html of [render({}), render({ whatsapp: "javascript:alert(1)", instagram: "https://user:pass@example.invalid/" })]) {
    assert.equal(section(html, "footer-channels-title"), "");
    assert.deepEqual(brands(html), []);
    assert.ok(!html.includes("Instagram принадлежит компании Meta"));
    assert.ok(section(html, "footer-contact-title").includes('href="/contact#lead-form"'));
  }
  const vkOnly = section(render({ vk: all.vk }), "footer-channels-title");
  assert.deepEqual(brands(vkOnly), []);
  assert.ok(vkOnly.includes(`href="${all.vk}"`));
});

test("IKS remains a direct, explicit Webmaster link without an automatic third-party counter", async () => {
  const html = render(all);
  const { YANDEX_WEBMASTER_INFO_URL } = await import("../lib/site-links.ts");
  assert.ok(html.includes(`href="${YANDEX_WEBMASTER_INFO_URL}"`));
  const iks = html.match(/<a[^>]*href="https:\/\/webmaster\.yandex\.ru\/siteinfo\/\?site=[^"<>]+"[^>]*>ИКС Яндекса<\/a>/u)?.[0];
  assert.ok(iks);
  assert.match(iks, /rel="noopener noreferrer"/);
  assert.match(iks, /referrerPolicy="no-referrer"/i);
  assert.doesNotMatch(html, /cycounter|yandex\.ru\/cycounter|background-image[^;]*yandex\.ru/u);
  const {readFileSync} = await import("node:fs");
  const layout = readFileSync(new URL("../app/(site)/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /yandex:\s*process\.env\.YANDEX_WEBMASTER_VERIFICATION/);
  assert.match(html, /href="\/privacy"/);
  assert.match(html, /Яндекс Карты API/u);
});
