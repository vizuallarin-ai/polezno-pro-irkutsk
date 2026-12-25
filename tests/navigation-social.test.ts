import test from "node:test";
import assert from "node:assert/strict";
import { groupMoreNavigationItems, buildTopNavigationEntries, uniqueNavigationLinks } from "../lib/navigation-presentation";
import { socialContactLinks, SOCIAL_MARKS } from "../lib/social-contact";
import { existsSync } from "node:fs";
import type { NavItem } from "../types/navigation";

test("guest route appears once and placement overrides do not reinsert new navigation ids", () => {
  const links: NavItem[] = [
    { id: "guest-saved", href: "/my", label: "Мой Иркутск", placement: "opportunities" },
    { id: "guest-old", href: "/my/", label: "Мой Иркутск", placement: "opportunities" },
    { id: "novel", href: "/info", label: "Новое", placement: "explore" },
    { id: "unclassified", href: "/unique", label: "Ещё", placement: "more" },
  ];
  const entries = buildTopNavigationEntries(links);
  const items = entries.flatMap((entry) => entry.kind === "group" ? entry.group.sections.flatMap(section=>section.items) : [entry.link]);
  assert.deepEqual(items.map(i => i.href), ["/updates"]); // Only code-owned compact destinations; My is a separate utility.
  assert.equal(groupMoreNavigationItems(links).groups.find(g => g.id === "opportunities")?.items.filter(i => i.href === "/my").length, 1);
});
test("navigation dedup preserves different query/anchor destinations and intentional label reuse", () => {
  const items: NavItem[] = ["/map?filter=all","/map?filter=places","/#places","/#baikal"].map((href,i)=>({href,id:String(i),label:"Карта"}));
  assert.equal(uniqueNavigationLinks(items).length, 4);
});
test("only configured HTTPS brand destinations render, with local official marks", () => {
  const links = socialContactLinks({ telegram:"https://t.me/portal", max:"javascript:alert(1)", whatsapp:"https://wa.me/123", instagram:"https://www.instagram.com/portal/" }, true);
  assert.deepEqual(links.direct.map(l=>l.brand), ["whatsapp"]);
  assert.deepEqual(links.channels.map(l=>l.brand), ["telegram","instagram"]);
  assert.deepEqual(socialContactLinks({}).channels, []);
  assert.equal(socialContactLinks({ instagram:"https://www.instagram.com/portal/" }).channels.length, 0);
  for(const { asset } of Object.values(SOCIAL_MARKS)) assert.ok(existsSync(`public${asset}`), asset);
});
