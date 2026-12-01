import assert from "node:assert/strict";
import test from "node:test";
import {
  hasAllowedLeadInterestCount,
  MAX_LEAD_INTERESTS,
  MAX_PUBLIC_LEAD_BODY_BYTES,
  publicLeadInterestsSchema,
  readLimitedJson,
  RequestBodyTooLargeError,
} from "../lib/leads-request-guard.mjs";

test("accepts a normal lead payload within the byte limit", async () => {
  const request = new Request("https://example.test/api/public/leads", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Анна", interests: ["архитектура", "история"] }),
  });

  assert.deepEqual(await readLimitedJson(request), {
    name: "Анна",
    interests: ["архитектура", "история"],
  });
});

test("rejects declared bodies over the limit before reading them", async () => {
  const request = new Request("https://example.test/api/public/leads", {
    method: "POST",
    headers: { "content-length": String(MAX_PUBLIC_LEAD_BODY_BYTES + 1) },
    body: "{}",
  });

  await assert.rejects(readLimitedJson(request), RequestBodyTooLargeError);
});

test("rejects streamed bodies over the limit even without a length header", async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("{"));
      controller.enqueue(new Uint8Array(MAX_PUBLIC_LEAD_BODY_BYTES));
      controller.close();
    },
  });
  const request = new Request("https://example.test/api/public/leads", {
    method: "POST",
    body,
    duplex: "half",
  });

  await assert.rejects(readLimitedJson(request), RequestBodyTooLargeError);
});

test("bounds interests before the Zod array parser runs", () => {
  assert.equal(hasAllowedLeadInterestCount([]), true);
  assert.equal(hasAllowedLeadInterestCount(Array(MAX_LEAD_INTERESTS).fill("history")), true);
  assert.equal(hasAllowedLeadInterestCount(Array(MAX_LEAD_INTERESTS + 1).fill("history")), false);
  assert.equal(hasAllowedLeadInterestCount("not-an-array"), true);
  assert.equal(publicLeadInterestsSchema.safeParse(Array(MAX_LEAD_INTERESTS).fill("history")).success, true);
  assert.equal(publicLeadInterestsSchema.safeParse(Array(MAX_LEAD_INTERESTS + 1).fill("history")).success, false);
  assert.equal(publicLeadInterestsSchema.safeParse(["x".repeat(161)]).success, false);
});
