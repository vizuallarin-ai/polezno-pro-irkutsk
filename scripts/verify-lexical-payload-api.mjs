#!/usr/bin/env node
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { getPayload, ValidationError } from "payload";
import { assertDisposableDatabaseUrl } from "../lib/build-database-guard.ts";

const databaseUrl = process.env.PHASE15_DISPOSABLE_DATABASE_URL?.trim() || "";
assertDisposableDatabaseUrl(databaseUrl);
process.env.DATABASE_URL = databaseUrl;
process.env.PAYLOAD_SECRET = process.env.PHASE15_PAYLOAD_SECRET?.trim() || randomBytes(32).toString("hex");

const { default: config } = await import("../payload.config.ts");
const payload = await getPayload({ config });
const slug = `lexical-link-e2e-${randomBytes(8).toString("hex")}`;
const baseArticle = {
  title: "Lexical link validation E2E fixture",
  slug,
  category: "history",
  status: "draft",
  excerpt: "Temporary disposable database validation fixture.",
  content: {
    root: {
      type: "root",
      version: 1,
      direction: null,
      format: "",
      indent: 0,
      children: [{
        type: "paragraph",
        version: 1,
        direction: null,
        format: "",
        indent: 0,
        children: [{
          type: "link",
          version: 3,
          fields: { url: "/explore/ulitsa-karla-marksa-istoriya", linkType: "custom", newTab: false },
          children: [{ type: "text", version: 1, text: "internal", detail: 0, format: 0, mode: "normal", style: "" }],
        }],
      }],
    },
  },
};

let createdId;
try {
  await assert.rejects(
    payload.create({
      collection: "articles",
      overrideAccess: true,
      data: {
        ...baseArticle,
        content: {
          ...baseArticle.content,
          root: {
            ...baseArticle.content.root,
            children: [{
              ...baseArticle.content.root.children[0],
              children: [{
                ...baseArticle.content.root.children[0].children[0],
                fields: { ...baseArticle.content.root.children[0].children[0].fields, url: "javascript:alert(1)" },
              }],
            }],
          },
        },
      },
    }),
    (error) => error instanceof ValidationError && error.status === 400,
  );
  const afterRejectedSave = await payload.find({
    collection: "articles",
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: true,
  });
  assert.equal(afterRejectedSave.docs.length, 0, "unsafe URL must not create an article");

  const created = await payload.create({
    collection: "articles",
    overrideAccess: true,
    data: baseArticle,
  });
  createdId = created.id;
  const stored = await payload.findByID({
    collection: "articles",
    id: created.id,
    depth: 0,
    overrideAccess: true,
  });
  assert.equal(stored._status, "draft");
  assert.equal(stored.status, "draft");
  assert.equal(stored.content?.root?.children?.[0]?.children?.[0]?.fields?.url, "/explore/ulitsa-karla-marksa-istoriya");

  const unsafeContent = structuredClone(stored.content);
  unsafeContent.root.children[0].children[0].fields.url = "javascript:alert(1)";
  await assert.rejects(
    payload.update({
      collection: "articles",
      id: created.id,
      overrideAccess: true,
      data: { content: unsafeContent },
    }),
    (error) => error instanceof ValidationError && error.status === 400,
  );
  const afterRejectedUpdate = await payload.findByID({
    collection: "articles",
    id: created.id,
    depth: 0,
    overrideAccess: true,
  });
  assert.equal(afterRejectedUpdate.content?.root?.children?.[0]?.children?.[0]?.fields?.url, "/explore/ulitsa-karla-marksa-istoriya");
  console.log("PASS: Payload API rejects unsafe Lexical URLs before persistence and preserves the draft on rejection.");
} finally {
  try {
    if (createdId !== undefined) {
      await payload.delete({
        collection: "articles",
        id: createdId,
        overrideAccess: true,
        context: { bypassDeleteGuards: true },
      });
      const remaining = await payload.find({
        collection: "articles",
        where: { slug: { equals: slug } },
        limit: 1,
        overrideAccess: true,
      });
      assert.equal(remaining.docs.length, 0, "temporary article must be removed from disposable database");
    }
  } finally {
    await payload.destroy();
    delete process.env.DATABASE_URL;
    delete process.env.PAYLOAD_SECRET;
  }
}
