import { strict as assert } from "node:assert";
import test from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MaterialVisualCard } from "../components/visual/material-visual-card";
import type { ExploreMaterialView } from "../lib/explore";

// The application uses Next's JSX transform. The standalone test also works
// with tsx's classic transform for imported TSX files.
Object.assign(globalThis, { React });

function card(title: string, subtitle?: string) {
  const material = { id: "test", slug: "old-public-slug", category: "history", title, subtitle,
    excerpt: "Самостоятельное описание материала.", coverUrl: "/images/test.webp", source: "cms" } as ExploreMaterialView;
  const link = MaterialVisualCard({ material });
  // Next's Link and Image require its bundler. Use the actual card's href and
  // its text children, skipping only the framework-owned image/link wrappers.
  const text = React.Children.toArray(link.props.children).slice(1);
  return renderToStaticMarkup(createElement("a", { href: link.props.href }, ...text));
}
test("a card renders three distinct text roles and keeps its permalink", () => {
  const html = card("Мавританский замок", "Здание музея с именами исследователей на фасаде");
  assert.match(html, /href="\/explore\/old-public-slug"/);
  assert.match(html, /<h3[^>]*>Мавританский замок<\/h3><p class="e5-story-deck">Здание музея с именами исследователей на фасаде<\/p><p[^>]*>Самостоятельное описание материала\.<\/p>/);
});
test("legacy title with a colon is not split and no empty subtitle is rendered", () => {
  const title = "Иркутск: город с длинным названием в заголовке без предустановленного разделения";
  const html = card(title);
  assert.ok(html.includes(">" + title + "</h3>"));
  assert.ok(!html.includes("e5-story-deck"));
});
