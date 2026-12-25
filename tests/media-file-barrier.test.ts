import { strict as assert } from "node:assert";
import { test } from "node:test";
import { classifyMediaPath, classifyOptimizerSource, trustedMediaProbeUrl, trustedOptimizerRedirectUrl, isAmbiguousOptimizerPath } from "../lib/media-file-barrier";
import { DEFAULT_SITE_HOST } from "../lib/site-url";

test("managed originals and derivatives normalize to one native ACL route", () => {
  for (const prefix of ["/media/", "/api/media/file/"]) {
    for (const name of ["photo.png", "photo-400x300.png", "photo%20name.webp", "%D1%84%D0%BE%D1%82%D0%BE.jpg"]) {
      const target = classifyMediaPath(prefix + name);
      assert.deepEqual(target, { kind: "managed", filename: decodeURIComponent(name), nativePath: "/api/media/file/" + name });
    }
  }
});
test("ambiguous filenames never become accessible paths", () => {
  for (const suffix of ["", ".", "..", "%2e%2e", "dir/file.png", "dir%2Ffile.png", "..%5cfile.png", "%00a.png", "%252f.png", "%bad"]) {
    assert.equal(classifyMediaPath("/media/" + suffix).kind, "invalid", suffix);
  }
  assert.equal(classifyMediaPath("/%6dedia/photo.png").kind, "invalid");
  assert.equal(classifyMediaPath("/assets/photo.png").kind, "unmanaged");
});
test("optimizer source cannot use managed path to make outbound request or bypass native ACL", () => {
  for (const origin of ["", `https://${DEFAULT_SITE_HOST}`, `https://www.${DEFAULT_SITE_HOST}`, "http://127.0.0.1:3203", "http://localhost:3001"]) {
    assert.deepEqual(classifyOptimizerSource(origin + "/media/photo.png"), { kind: "managed", filename: "photo.png", nativePath: "/api/media/file/photo.png" });
  }
  for (const source of ["/media/photo.png?token=secret", "/media/photo.png#hash", "/media/dir%2Fphoto.png", `/foo/../media/photo.png`, `https://u:p@${DEFAULT_SITE_HOST}/media/photo.png`]) {
    assert.equal(classifyOptimizerSource(source).kind, "invalid", source);
  }
  assert.equal(classifyOptimizerSource("https://api.qrserver.com/v1/create-qr-code/?size=100x100").kind, "unmanaged");
  assert.equal(classifyOptimizerSource("/assets/static.png").kind, "unmanaged");
});
test("loopback probe origin is derived solely from validated runtime port", () => {
  assert.equal(trustedMediaProbeUrl("/api/media/file/photo.png", "3001"), "http://127.0.0.1:3001/api/media/file/photo.png");
  for (const port of [undefined, "", "0", "65536", "3001/evil", "https://example.com", "1e3"]) assert.equal(trustedMediaProbeUrl("/api/media/file/photo.png", port), null);
  for (const path of ["https://example.com/media/photo.png", "/media/photo.png", "/api/media/file/../a", "/api/media/file/a%2Fb"]) assert.equal(trustedMediaProbeUrl(path, "3001"), null);
});

test("optimizer redirect only targets configured canonical or exact loopback origin", () => {
  const params = new URLSearchParams({ url: "/api/media/file/photo.png", w: "640", q: "75" });
  const pub = trustedOptimizerRedirectUrl(params, `https://${DEFAULT_SITE_HOST}`, "3001");
  assert.equal(pub?.origin, `https://${DEFAULT_SITE_HOST}`);
  assert.equal(pub?.pathname, "/_next/image");
  assert.equal(pub?.searchParams.get("url"), "/api/media/file/photo.png");
  assert.equal(trustedOptimizerRedirectUrl(params, "http://127.0.0.1:3206", "3206")?.origin, "http://127.0.0.1:3206");
  for (const origin of ["http://127.0.0.1:3000", "https://evil.example", `https://${DEFAULT_SITE_HOST}:3001`, `https://x@${DEFAULT_SITE_HOST}`, `https://${DEFAULT_SITE_HOST}/other`, `https://${DEFAULT_SITE_HOST}/?x=y`]) {
    assert.equal(trustedOptimizerRedirectUrl(params, origin, "3206"), null, origin);
  }
});
test("route detection rejects encoded letters, separators, dot traversal, mixed case and double aliases", () => {
  for (const path of ["/%6dedia/private.png", "/media%2Fprivate.png", "/%256dedia/private.png", "/m%65dia/private.png", "/media%5cprivate.png", "/foo%2F..%2Fmedia%2Fprivate.png", "/foo/../media/private.png", "/MEDIA/private.png", "/media//private.png", "/media/./private.png", "/%2Fmedia/private.png", "/api%2Fmedia%2Ffile/private.png", "/API/media/file/private.png"]) {
    assert.equal(classifyMediaPath(path).kind, "invalid", path);
  }
  for (const path of ["/%5fnext/image", "/_next%2Fimage", "/_next/image/extra", "/_NEXT/IMAGE", "/%255fnext/image", "/foo%2F..%2F_next%2Fimage"]) assert.equal(isAmbiguousOptimizerPath(path), true, path);
  assert.equal(isAmbiguousOptimizerPath("/_next/image"), false);
  assert.equal(isAmbiguousOptimizerPath("/_next/static/chunks/a.js"), false);
  for (const path of ["/manifest.webmanifest", "/sw.js", "/favicon.ico", "/_next/static/chunks/a.js", "/api/health", "/%D0%B8%D1%80%D0%BA%D1%83%D1%82%D1%81%D0%BA"]) assert.equal(classifyMediaPath(path).kind,"unmanaged",path);
});