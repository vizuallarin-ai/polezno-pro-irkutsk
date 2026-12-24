/**
 * ADMIN.E unit checks: roles, access matrix predicates, delete guards, article sync.
 * Run: npx tsx scripts/test-admin-e-access.ts
 */
import assert from "node:assert/strict";
import {
  adminPanelAccess,
  canHardDelete,
  canManageContent,
  canManageLeads,
  canManageUsers,
  canAccessSystemCollections,
  contentDeleteAccess,
  isContentEditor,
  isDeveloper,
  isOwner,
  isOwnerOrDeveloper,
  leadsCreateAccess,
  leadsDeleteAccess,
  makerReadAccess,
  mediaDeleteAccess,
  minimizeEditorIdentity,
  staffOnlyRead,
  ownerOrDeveloperPanelAccess,
} from "../payload/access";
import { articleStatusSyncBeforeChange } from "../payload/hooks/article-status-sync";
import {
  createContentDeleteGuard,
  leadsBeforeDeleteGuard,
  usersBeforeChangeGuard,
  usersBeforeDeleteGuard,
} from "../payload/hooks/delete-guards";
import { Users } from "../payload/collections/Users";
import { Places } from "../payload/collections/Places";
import { Leads } from "../payload/collections/Leads";
import { Navigation } from "../payload/globals/Navigation";
import { SiteSettings } from "../payload/globals/SiteSettings";
import { PublicHeadings } from "../payload/globals/PublicHeadings";
import { ROLE_OPTIONS, roleOf } from "../payload/roles";
import { ARTICLE_VERSIONS, CONTENT_VERSIONS, GLOBAL_VERSIONS } from "../payload/versioning";

let passed = 0;

async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  }
}

async function main() {
  await check("role options cover target model", () => {
    assert.deepEqual(
      ROLE_OPTIONS.map((o) => o.value).sort(),
      ["admin", "coordinator", "developer", "editor"]
    );
    assert.equal(roleOf({ role: "admin" }), "admin");
    assert.equal(roleOf({ role: "nope" as never }), null);
  });

  await check("role predicates", () => {
    const owner = { req: { user: { role: "admin" } } } as never;
    const editor = { req: { user: { role: "editor" } } } as never;
    const developer = { req: { user: { role: "developer" } } } as never;
    const anon = { req: { user: null } } as never;

    assert.equal(isOwner(owner), true);
    assert.equal(isContentEditor(editor), true);
    assert.equal(isDeveloper(developer), true);
    assert.equal(isOwnerOrDeveloper(editor), false);
    assert.equal(adminPanelAccess(editor), true);
    assert.equal(adminPanelAccess(anon), false);
    assert.equal(canManageContent(editor), true);
    assert.equal(canManageLeads(editor), false);
    assert.equal(canManageLeads(owner), true);
    assert.equal(canManageUsers(editor), false);
    assert.equal(canHardDelete(owner), false);
    assert.equal(canHardDelete(developer), true);
    assert.equal(leadsCreateAccess(editor), false);
    assert.equal(leadsDeleteAccess(owner), false);
    assert.equal(leadsDeleteAccess(developer), true);
    assert.equal(mediaDeleteAccess(editor), false);
    assert.equal(contentDeleteAccess(editor), true);
  });

  await check("actual auth collection admits staff without granting Users CRUD", async () => {
    for (const role of ["admin", "editor", "developer", "coordinator", "verifier", "unknown", null]) {
      const args = { req: { user: role ? { role } : null } } as never;
      const staff = role === "admin" || role === "editor" || role === "developer" || role === "coordinator";
      const privileged = role === "admin" || role === "developer";
      assert.equal(await Users.access!.admin!(args), staff, `admin ${role}`);
      for (const action of ["create", "read", "update", "delete"] as const) {
        assert.equal(await Users.access![action]!(args), privileged, `Users ${action} ${role}`);
      }
      assert.equal(await Leads.access!.read!(args), privileged, `CRM read ${role}`);
      assert.equal(await Leads.access!.create!(args), privileged, `CRM create ${role}`);
      assert.equal(await Leads.access!.update!(args), privileged, `CRM update ${role}`);
    }
  });

  await check("editor may read only their own trusted auth/me or account identity", async () => {
    const user = { id: 21, role: "editor", collection: "users" };
    const read = Users.access!.read!;
    const self = { id: { equals: 21 } };
    for (const [pathname, payloadAPI, id, expected] of [
      ["/api/users/me", "REST", 21, self],
      ["/api/users/me", "REST", 22, false],
      ["/api/users/me", "REST", undefined, false],
      ["/api/users/me", "local", 21, false],
      ["/admin/account", "local", 21, self],
      ["/admin/account", "local", undefined, self],
      ["/admin/account", "local", 22, false],
      ["/admin/account", "REST", 21, false],
      ["/api/users", "REST", undefined, false],
      ["/api/users/21", "REST", 21, false],
      ["/api/users/22", "REST", 22, false],
      ["/admin/collections/users", "local", 21, false],
    ]) {
      assert.deepEqual(await read({ req: { user, pathname, payloadAPI }, id } as never), expected, String(pathname));
    }
    assert.equal(await read({ req: { user: { ...user, collection: "travelers" }, pathname: "/api/users/me", payloadAPI: "REST" }, id: 21 } as never), false);
    assert.equal(await read({ req: { user: { ...user, role: "verifier" }, pathname: "/api/users/me", payloadAPI: "REST" }, id: 21 } as never), false);
    assert.equal(await Users.access!.update!({ req: { user, pathname: "/admin/account", payloadAPI: "local" }, id: 21 } as never), false);
  });

  await check("editor identity responses hide session list and credentials without mutating auth data", () => {
    const user = { id: 21, role: "editor" as const, collection: "users" };
    const doc = { id: 21, name: "Fixture", email: "test@example.invalid", role: "editor", createdAt: "t", updatedAt: "t", sessions: [{ id: "fixture-session" }], salt: "fixture", hash: "fixture", resetPasswordToken: "fixture", unknownPrivate: "fixture" };
    assert.deepEqual(minimizeEditorIdentity(doc, user), { id: 21, name: "Fixture", email: "test@example.invalid", role: "editor", createdAt: "t", updatedAt: "t" });
    assert.equal(doc.sessions.length, 1);
    assert.equal(minimizeEditorIdentity(doc, { ...user, role: "admin" }), doc);
    assert.equal(minimizeEditorIdentity(doc, { ...user, id: 22 }), doc);
  });

  await check("actual Places admin/read/create/update/versions agree for staff; developer-only delete", async () => {
    for (const role of ["admin", "editor", "developer", "verifier", null]) {
      const args = { req: { user: role ? { role } : null } } as never;
      const staff = role === "admin" || role === "editor" || role === "developer" || role === "coordinator";
      assert.equal(staffOnlyRead(args), staff);
      assert.equal(await Places.access!.admin!(args), staff);
      for (const action of ["read", "create", "update", "readVersions"] as const) {
        assert.equal(await Places.access![action]!(args), staff, `Places ${action} ${role}`);
      }
      assert.equal(await Places.access!.delete!(args), role === "developer");
    }
  });

  await check("current public settings remain readable; editing and historical settings are privileged", async () => {
    for (const role of ["admin", "editor", "developer", "verifier", null]) {
      const args = { req: { user: role ? { role } : null } } as never;
      const privileged = role === "admin" || role === "developer";
      for (const global of [SiteSettings, Navigation]) {
        assert.equal(await global.access!.read!(args), true);
        assert.equal(await global.access!.update!(args), privileged);
        assert.equal(await global.access!.readVersions!(args), privileged);
      }
      const editorial = role === "admin" || role === "editor" || role === "developer";
      assert.equal(await PublicHeadings.access!.update!(args), editorial);
      assert.equal(await PublicHeadings.access!.readVersions!(args), editorial);
    }
  });

  await check("role default is least-privilege and explicit bootstrap is retained", () => {
    const role = Users.fields.find((field) => "name" in field && field.name === "role");
    assert.ok(role && role.type === "select");
    assert.equal(role.defaultValue, "editor");
    assert.equal(role.required, true);
  });

  await check("defense-in-depth user guards reject non-privileged actors", async () => {
    const editor = { req: { user: { role: "editor" } }, operation: "create", data: { role: "admin" } } as never;
    await assert.rejects(() => usersBeforeChangeGuard(editor), /Недостаточно прав/);
    await assert.rejects(() => usersBeforeDeleteGuard(editor), /Недостаточно прав/);
  });

  await check("maker public read matches placement gate", () => {
    const anon = { req: { user: null } } as never;
    assert.deepEqual(makerReadAccess(anon), {
      and: [
        { status: { equals: "published" } },
        { placementStatus: { equals: "active" } },
      ],
    });
  });

  await check("article status sync", () => {
    const published = articleStatusSyncBeforeChange({
      data: { status: "published", title: "T" },
      originalDoc: { status: "draft" },
    } as never);
    assert.equal((published as { _status: string })._status, "published");

    const archived = articleStatusSyncBeforeChange({
      data: { status: "archived" },
      originalDoc: { status: "published", _status: "published" },
    } as never);
    assert.equal((archived as { _status: string })._status, "draft");
  });

  await check("leads delete guard blocks owner", async () => {
    await assert.rejects(
      () =>
        leadsBeforeDeleteGuard({
          req: { user: { role: "admin" } },
        } as never),
      /Заявки не удаляются/
    );
  });

  await check("content delete guard blocks published for owner", async () => {
    const guard = createContentDeleteGuard();
    await assert.rejects(
      () =>
        guard({
          id: 1,
          collection: { slug: "excursions" },
          req: {
            user: { role: "admin" },
            payload: {
              findByID: async () => ({ status: "published" }),
            },
          },
        } as never),
      /опубликованный/
    );
  });

  await check("version retention constants are finite", () => {
    assert.equal(CONTENT_VERSIONS.maxPerDoc, 25);
    assert.equal(ARTICLE_VERSIONS.maxPerDoc, 40);
    assert.equal(GLOBAL_VERSIONS.max, 25);
    assert.ok(ARTICLE_VERSIONS.drafts);
  });

  await check("content delete guard allows archived for owner", async () => {
    const guard = createContentDeleteGuard();
    await guard({
      id: 2,
      collection: { slug: "excursions" },
      req: {
        user: { role: "admin" },
        payload: {
          findByID: async () => ({ status: "archived" }),
        },
      },
    } as never);
  });

  await check("developer bypasses content delete guard", async () => {
    const guard = createContentDeleteGuard();
    await guard({
      id: 3,
      collection: { slug: "excursions" },
      req: {
        user: { role: "developer" },
        payload: {
          findByID: async () => ({ status: "published" }),
        },
      },
    } as never);
  });

  await check("editor cannot manage leads or users", () => {
    const editor = { req: { user: { role: "editor" } } } as never;
    assert.equal(canManageLeads(editor), false);
    assert.equal(canManageUsers(editor), false);
    assert.equal(leadsCreateAccess(editor), false);
  });

  console.log(`\nADMIN.E access checks passed: ${passed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
