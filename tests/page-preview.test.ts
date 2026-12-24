import test from "node:test";
import assert from "node:assert/strict";
import { buildPagePreviewModel } from "@/lib/admin/page-preview";
const owner={id:1,collection:"users",role:"admin" as const};
const editor={id:2,collection:"users",role:"editor" as const};

test("DEV-06 only exposes the real staff registry and native editing links",()=>{
 assert.equal(buildPagePreviewModel(null),null);
 assert.equal(buildPagePreviewModel({...owner,collection:"travelers"}),null);
 const o=buildPagePreviewModel(owner)!,e=buildPagePreviewModel(editor)!;
 assert.equal(o.fields.length,552);assert.equal(e.fields.length,497);
 assert.ok(!e.fields.some(f=>f.storage==="site-settings"||f.storage==="navigation"));
 assert.ok(o.fields.every(f=>/^\/admin\/(globals|collections)\/[a-z-]+$/.test(f.editHref)));
 assert.ok(!JSON.stringify(o).match(/submittedBy|leadNotificationEmail|providerRawResponse|"default":|"value":|"password":/i));
});
test("fixed pages are code-owned; unresolved record slugs and historical slots never invent preview routes",()=>{
 const m=buildPagePreviewModel(owner)!;
 assert.equal(m.pages[0].href,"/");
 assert.equal(new Set(m.pages.map(p=>p.href)).size,m.pages.length);
 assert.ok(m.pages.every(p=>p.href.startsWith("/")&&!p.href.startsWith("//")&&!p.href.includes(":")&&!p.href.startsWith("/admin")&&!p.href.startsWith("/api")));
 const hero=m.fields.find(f=>f.id==="home_hero_title")!;
 assert.ok(hero.locations.some(l=>l.page==="/"&&l.anchor==="hero-title"));
 assert.equal(hero.editHref,"/admin/globals/public-headings");
 assert.ok(m.fields.filter(f=>f.state!=="registered").every(f=>!f.locations.length));
 const article=m.fields.find(f=>f.id==="articles:title")!;
 assert.equal(article.needsRecord,true);assert.equal(article.editHref,"/admin/collections/articles");
 assert.ok(!article.locations.some(l=>l.page.includes(":slug")));
 assert.ok(m.fields.find(f=>f.id==="contact_chrome_24")?.locations.length===4);
});
