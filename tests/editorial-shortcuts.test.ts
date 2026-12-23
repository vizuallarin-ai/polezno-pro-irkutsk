import test from "node:test";
import assert from "node:assert/strict";
import type { PayloadRequest } from "payload";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fetchEditorialShortcuts } from "../payload/dashboard/editorial-shortcuts";
import { EditorialShortcutsPanel } from "../payload/components/EditorialShortcutsPanel";

function setup(role: string | null, docs: unknown[], fail = false) {
  const calls: Record<string, unknown>[] = [];
  const user = role === null ? null : { collection: "users", role, id: 12 };
  const req = {
    user,
    payload: {
      find: async (args: Record<string, unknown>) => {
        calls.push(args);
        if (fail) throw new Error("synthetic read failure");
        return { docs };
      },
    },
  } as unknown as PayloadRequest;
  return { req, calls };
}

for (const role of ["admin", "developer", "editor"]) {
  test(`editorial shortcuts: ${role} only reads its own accessible project ID`, async () => {
    const { req, calls } = setup(role, [{ key: "project", id: 19 }]);
    const links = await fetchEditorialShortcuts(req);
    assert.deepEqual(links?.project, { state: "found", href: "/admin/collections/passport-pages/19" });
    assert.equal(calls.length, 1);
    const q = calls[0];
    assert.equal(q.collection, "passport-pages");
    assert.equal(q.req, req);
    assert.equal(q.user, req.user);
    assert.equal(q.overrideAccess, false);
    assert.deepEqual(q.where, { key: { equals: "project" } });
    assert.deepEqual(q.select, { key: true });
    assert.equal(q.limit, 1);
    assert.equal(q.depth, 0);
    const url = new URL(links!.pendingPhotosHref, "http://local.invalid");
    assert.equal(url.pathname, "/admin/collections/photos");
    assert.equal(url.searchParams.get("where[moderationStatus][equals]"), "pending");
    const html = renderToStaticMarkup(createElement(EditorialShortcutsPanel, { shortcuts: links }));
    assert.match(html, /СМИ о нас/);
    assert.ok(html.includes('href="/passport"'));
    assert.ok(!html.includes("/admin/collections/leads"));
  });
}

test("unrecognised role and anonymous visitor see no tools and run no query", async () => {
  for (const role of [null, "tourist", "partner"]) {
    const { req, calls } = setup(role, [{ key: "project", id: 19 }]);
    const links = await fetchEditorialShortcuts(req);
    assert.equal(links, null);
    assert.equal(calls.length, 0);
    assert.equal(renderToStaticMarkup(createElement(EditorialShortcutsPanel, { shortcuts: links })), "");
  }
});

test("missing and unavailable projects have different copy; both keep a filtered, read-only path", async () => {
  for (const [fail, expected] of [[false, "missing"], [true, "unavailable"]] as const) {
    const { req } = setup("editor", [], fail);
    const links = await fetchEditorialShortcuts(req);
    assert.equal(links?.project.state, expected);
    const link = new URL(links!.project.href, "http://local.invalid");
    assert.equal(link.pathname, "/admin/collections/passport-pages");
    assert.equal(link.searchParams.get("where[key][equals]"), "project");
    const html = renderToStaticMarkup(createElement(EditorialShortcutsPanel, { shortcuts: links }));
    assert.ok(html.includes(fail ? "Не удалось проверить" : "Среди доступных страниц"));
    assert.ok(!html.includes("/create"));
  }
});

test("adult or child passports never become the edit target for media coverage", async () => {
  for (const key of ["adult", "child"]) {
    const { req } = setup("admin", [{ key, id: 31 }]);
    const links = await fetchEditorialShortcuts(req);
    assert.equal(links?.project.state, "unavailable");
    assert.ok(!links?.project.href.endsWith("/31"));
  }
});
