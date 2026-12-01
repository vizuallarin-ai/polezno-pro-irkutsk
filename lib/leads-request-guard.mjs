import { z } from "zod";

export const MAX_PUBLIC_LEAD_BODY_BYTES = 64 * 1024;
export const MAX_LEAD_INTERESTS = 20;
export const publicLeadInterestsSchema = z
  .array(z.string().max(160))
  .max(MAX_LEAD_INTERESTS)
  .optional();

export class RequestBodyTooLargeError extends Error {
  constructor() {
    super("Request body exceeds the allowed size.");
    this.name = "RequestBodyTooLargeError";
  }
}

export function hasAllowedLeadInterestCount(value) {
  return !Array.isArray(value) || value.length <= MAX_LEAD_INTERESTS;
}

export async function readLimitedJson(request, maxBytes = MAX_PUBLIC_LEAD_BODY_BYTES) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new TypeError("maxBytes must be a positive safe integer.");
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declaredBytes = Number(contentLength);
    if (!Number.isSafeInteger(declaredBytes) || declaredBytes < 0) {
      throw new SyntaxError("Invalid Content-Length.");
    }
    if (declaredBytes > maxBytes) throw new RequestBodyTooLargeError();
  }

  if (!request.body) throw new SyntaxError("Request body is missing.");

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      try {
        await reader.cancel();
      } catch {
        // The size limit is already enforced even if the upstream stream closed.
      }
      throw new RequestBodyTooLargeError();
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}
