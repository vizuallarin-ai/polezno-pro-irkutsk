import assert from "node:assert/strict";
import test from "node:test";
import { revalidateAfterDelete } from "../payload/hooks/revalidate";

test("article delete sends an authenticated path revalidation for its slug", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_SERVER_URL;
  const originalSecret = process.env.REVALIDATE_SECRET;
  const originalFetch = globalThis.fetch;
  let captured: { url: string; secret: string | null; body: unknown } | undefined;

  process.env.NEXT_PUBLIC_SERVER_URL = "http://127.0.0.1:3336";
  process.env.REVALIDATE_SECRET = "phase-b2-unit-only";
  globalThis.fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    captured = {
      url: String(input),
      secret: headers.get("x-revalidate-secret"),
      body: JSON.parse(String(init?.body ?? "{}")) as unknown,
    };
    return new Response("{}", { status: 200 });
  };

  try {
    await revalidateAfterDelete({
      doc: { slug: "editorial-layout-check" },
      collection: { slug: "articles" },
    } as unknown as Parameters<typeof revalidateAfterDelete>[0]);
    assert.deepEqual(captured, {
      url: "http://127.0.0.1:3336/api/revalidate",
      secret: "phase-b2-unit-only",
      body: { collection: "articles", slug: "editorial-layout-check" },
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SERVER_URL;
    else process.env.NEXT_PUBLIC_SERVER_URL = originalUrl;
    if (originalSecret === undefined) delete process.env.REVALIDATE_SECRET;
    else process.env.REVALIDATE_SECRET = originalSecret;
  }
});