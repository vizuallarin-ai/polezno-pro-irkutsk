import assert from "node:assert/strict";
import test from "node:test";
import { publicPlaceImage, publicPlacePhotos } from "@/lib/public-place-media";
import { selectHomePlaces } from "@/lib/home-places";
import { Media } from "@/payload/collections/Media";
import { publicMediaCreditUrl } from "@/lib/public-media-credit";
import type { Place } from "@/payload-types";
import type { PayloadRequest } from "payload";

const privateImage = { id: 1, visibility: "private", url: "/api/media/file/private.png", alt: "PRIVATE", caption: "PRIVATE" };
const publicImage = { id: 2, visibility: "public", url: "/api/media/file/public.png", alt: "Public alt", caption: "Public credit", sourceReference: "DO NOT SERIALIZE", ownerMediaId: "DO NOT SERIALIZE" };

test("public place media projection strips private/unresolved media and omits raw metadata", () => {
  const rows = [{ image: privateImage, caption: "private caption" }, { image: 3 }, { image: publicImage, caption: "public caption" }] as unknown as Place["photos"];
  assert.deepEqual(publicPlacePhotos(rows), [{ image: { id: 2, visibility: "public", url: publicImage.url, alt: publicImage.alt, caption: publicImage.caption }, caption: "public caption", id: undefined }]);
  assert.equal(publicPlaceImage({ ...publicImage, visibility: undefined }), undefined);
  assert.equal(publicPlaceImage({ ...publicImage, url: "//external.invalid/photo.png" }), undefined);
  assert.equal(publicPlaceImage({ ...publicImage, url: "https://external.invalid/photo.png" }), undefined);
});

test("home skips private and unresolved first images, retains legitimate public caption and URL", () => {
  const [place] = selectHomePlaces([{ id: 7, title: "Place", photos: [{ image: privateImage, caption: "private caption" }, { image: 3 }, { image: publicImage, caption: "public caption" }] }], []);
  assert.equal(place.photoUrl, publicImage.url);
  assert.equal(place.photoAlt, publicImage.alt);
  assert.equal(place.photoCaption, "public caption");
  assert(!JSON.stringify(place).includes("PRIVATE"));
});

test("native sourceReference read is staff only, not public/coordinator", async () => {
  const field = Media.fields.find(f => "name" in f && f.name === "sourceReference");
  assert(field && "access" in field && field.access?.read);
  for (const role of [undefined, "coordinator", "admin", "editor", "developer"] as const) {
    const req = { user: role ? { role } : null } as PayloadRequest;
    assert.equal(await field.access.read({ req }), role === "admin" || role === "editor" || role === "developer");
  }
});

test("public attribution accepts a narrow HTTPS URL, not raw paths, credentials, query tokens or private hosts", () => {
  assert.equal(publicMediaCreditUrl("https://example.com/credit"), "https://example.com/credit");
  assert.equal(publicMediaCreditUrl("https://commons.wikimedia.org/wiki/File:Example.jpg"), "https://commons.wikimedia.org/wiki/File:Example.jpg");
  for (const source of ["C:\\private\\source", "/home/private/file", "private note", "file:///private", "https://user:pass@example.com/credit", "http://example.com/credit", "https://example.com/credit?token=secret", "https://example.com/credit#private", "https://example.com/credit?", "https://example.com/credit#", "https://localhost/credit", "https://host.local/credit", "https://media.internal/credit", "https://storage/credit", "https://127.0.0.1/credit", "https://127.1/credit", "https://[::1]/credit", "https://172.16.0.1/credit", "https://example.com:8443/credit", "https:\\example.com\\credit", "https://example.com/path%0aevil", "https://example.invalid/credit"]) {
    assert.equal(publicMediaCreditUrl(source), undefined, source);
  }
});