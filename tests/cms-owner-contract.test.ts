import assert from "node:assert/strict";
import test from "node:test";
import { getHomeCtas, resolveHomeCtaOverrides } from "../lib/home-ctas";
import { resolveHomeScenarios, resolveHomeTopics } from "../lib/home-content";
import { resolveNavigationItems } from "../lib/navigation";
import { resolveNavigationEditorRows } from "../lib/navigation-constants";
import { pathsForRevalidate } from "../lib/revalidate-paths";
import { contactsForDisplay, validatePublicHttpsUrl } from "../lib/contact-display";

test("Hero and final home CTA share presentation overrides but retain source attribution", () => {
  const overrides = resolveHomeCtaOverrides({
    program: { label: "Обсудить прогулку", order: 0, href: "javascript:alert(1)", visible: false },
    event: { label: "События", order: 1, visible: false },
    unknown: { label: "Неизвестный сценарий", href: "/admin" },
  });
  const hero = getHomeCtas("home-hero", overrides);
  const final = getHomeCtas("home-final", overrides);

  assert.equal(hero.find((cta) => cta.key === "program")?.label, "Обсудить прогулку");
  assert.ok(hero.some((cta) => cta.key === "program"), "required CTA cannot be hidden");
  assert.ok(!hero.some((cta) => cta.key === "event"), "optional CTA may be hidden");
  assert.equal(final.find((cta) => cta.key === "program")?.sourceBlock, "home-final");
  assert.match(final.find((cta) => cta.key === "program")?.href ?? "", /sourceBlock=home-final/u);
  assert.doesNotMatch(final.find((cta) => cta.key === "program")?.href ?? "", /javascript:|home-hero/u);
  assert.equal(overrides.program?.visible, false, "the presentation setting is retained without hiding a required CTA");
  assert.equal("href" in (overrides.program ?? {}), false, "CMS cannot override the route contract");
  assert.equal("unknown" in overrides, false, "unknown CTA keys are ignored");
});

test("scenario resolver preserves stable safe destinations and ignores arbitrary CMS hrefs", () => {
  const scenarios = resolveHomeScenarios({
    local: {
      title: "Иркутянам",
      order: 0,
      href: "javascript:alert(1)",
      destinationId: "business",
      body: "Редакционный текст",
      photo: {
        status: "published",
        moderationStatus: "approved",
        permissionConfirmed: true,
        rightsType: "licensed",
        title: "Иркутск зимой",
        imageAlt: "Иркутская улица зимой",
        image: { url: "/media/irkutsk-winter.webp" },
        authorName: "Автор фото",
        licenseText: "CC BY 4.0",
        sourceUrl: "https://example.org/photo",
      },
      relatedArticles: [{ slug: "draft-story", title: "Черновик", status: "draft", _status: "draft" }],
      relatedRoutes: [{ slug: "published-route", title: "Опубликованный маршрут", status: "published" }],
    },
    guest: { order: 2, visible: false },
  });

  assert.equal(scenarios[0]?.id, "local");
  assert.equal(scenarios[0]?.title, "Иркутянам");
  assert.equal(scenarios[0]?.href, "/business");
  assert.equal(scenarios[0]?.body, "Редакционный текст");
  assert.equal(scenarios[0]?.photo?.alt, "Иркутская улица зимой");
  assert.equal(scenarios[0]?.photo?.credit, "Автор фото");
  assert.equal(scenarios[0]?.photo?.licenseHref, "https://creativecommons.org/licenses/by/4.0/");
  assert.deepEqual(scenarios[0]?.relatedMaterials?.map((item) => item.href) ?? [], ["/map/published-route"]);
  assert.ok(!scenarios.some((scenario) => scenario.id === "guest"));
});

test("Baikal and club topics expose only approved content and keep the club hidden until prepared", () => {
  const topics = resolveHomeTopics({
    baikal: {
      title: "Байкал из Иркутска",
      description: "Редакционное описание",
      body: "Дополнительный материал",
      visible: true,
      photo: {
        status: "published",
        moderationStatus: "approved",
        permissionConfirmed: true,
        rightsType: "licensed",
        image: { url: "/media/baikal.webp" },
        authorName: "Автор фото",
      },
      relatedArticles: [
        { slug: "published", title: "Опубликовано", status: "published", _status: "published" },
        { slug: "draft", title: "Черновик", status: "draft", _status: "draft" },
      ],
    },
    club: { title: "Клуб", description: "Описание клуба", visible: true, externalUrl: "javascript:alert(1)" },
  });

  assert.equal(topics.baikal.visible, true);
  assert.equal(topics.baikal.body, "Дополнительный материал");
  assert.equal(topics.baikal.photo?.credit, "Автор фото");
  assert.deepEqual(topics.baikal.relatedMaterials.map((item) => item.href), ["/explore/published"]);
  assert.equal(topics.club.visible, true);
  assert.equal(topics.club.title, "Клуб");
  assert.equal("href" in topics.club, false, "URL remains owned by the Navigation global");
  assert.equal(resolveHomeTopics(undefined).club.visible, false);

  const unsafePhoto = resolveHomeTopics({
    baikal: { photo: { status: "published", moderationStatus: "approved", permissionConfirmed: false, rightsType: "licensed", image: { url: "/media/unsafe.webp" } } },
  });
  assert.equal(unsafePhoto.baikal.photo, undefined);
});

test("contact display rejects unsafe or non-HTTPS CMS destinations", () => {
  const contact = contactsForDisplay({
    email: " owner@example.org ",
    telegram: "javascript:alert(1)",
    max: "http://messenger.example.org",
    whatsapp: "https://wa.me/79990000000",
  });

  assert.equal(contact.email, "owner@example.org");
  assert.equal(contact.telegram, undefined);
  assert.equal(contact.max, undefined);
  assert.equal(contact.whatsapp, "https://wa.me/79990000000");
  assert.equal(validatePublicHttpsUrl("https://example.org"), true);
  assert.match(String(validatePublicHttpsUrl("javascript:alert(1)")), /HTTPS/u);
});

test("navigation labels and placements are editable without exposing arbitrary routes", () => {
  const items = resolveNavigationItems([
    { itemId: "about", label: "О команде", placement: "more", visible: false, href: "javascript:alert(1)" },
    { itemId: "club", label: "Клуб", externalUrl: "https://boosty.to.evil.example/path" },
    { itemId: "unknown", label: "Скрытый путь", href: "/admin" },
  ]);
  const about = items.find((item) => item.id === "about");
  const club = items.find((item) => item.id === "club");
  const passport = items.find((item) => item.id === "passport");

  assert.equal(about?.label, "О команде");
  assert.equal(about?.href, "/about");
  assert.ok(items.some((item) => item.id === "about"), "required page stays visible");
  assert.equal(passport?.href, "/passport");
  assert.equal(club?.href, "https://boosty.to/polezno_irkutsk");
  assert.ok(!items.some((item) => item.id === "unknown"));
});

test("navigation editor defaults from the stable allowlist and maps legacy hrefs without dropping unknown rows", () => {
  const rows = resolveNavigationEditorRows([
    { href: "/about", label: "О проекте" },
    { href: "/owner-custom-link", label: "Legacy row" },
  ]);

  assert.equal(rows[0]?.itemId, "about");
  assert.equal(rows[0]?.href, "/about", "legacy technical data remains in the editor response");
  assert.equal(rows[1]?.label, "Legacy row");
  assert.ok(rows.some((row) => row.itemId === "passport"));
  assert.ok(rows.some((row) => row.itemId === "club"));
  assert.equal(rows.length, 17, "legacy rows are preserved and all known destinations are available");
  assert.ok(rows.some((row) => row.itemId === "contact"), "contact navigation remains available");
});

test("changing a published photo invalidates the homepage hero and gallery", () => {
  const paths = pathsForRevalidate({ collection: "photos", slug: "hero-photo" });
  assert.ok(paths.includes("/"));
  assert.ok(paths.includes("/explore/photos"));
  assert.ok(paths.includes("/explore/photos/hero-photo"));
});

test("updating a managed place revalidates the public passport and private preview", () => {
  const paths = pathsForRevalidate({ collection: "places" });
  assert.ok(paths.includes("/passport"));
  assert.ok(paths.includes("/passport-preview"));
});
