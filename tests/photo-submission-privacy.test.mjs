import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("submission maps only explicit public author and keeps contact in restricted fields", () => {
  const route=readFileSync(new URL("../app/api/photos/submit/route.ts",import.meta.url),"utf8");
  const collection=readFileSync(new URL("../payload/collections/Photos.ts",import.meta.url),"utf8");
  assert.match(route,/authorName: sanitizeLeadText\(meta\.authorName, 200\) \|\| undefined,/);
  assert.match(route,/submittedByName: name,/);
  for(const field of ["submittedByName","submittedByContact","submittedByEmail"]) {
    assert.ok(collection.split('name: "'+field+'"')[1].slice(0,200).includes("read: adminFieldAccess"));
  }
});
