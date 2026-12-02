"use client";

import {
  LinkFeatureClient,
  LinkNode,
} from "@payloadcms/richtext-lexical/client";
import { sanitizeRelativeOrPayloadUrl } from "./safe-relative-url";

type PatchedLinkNodePrototype = typeof LinkNode.prototype & {
  __irkportalRelativeUrlSanitizerPatched?: true;
};

function allowSafeRelativeUrls(): void {
  const prototype = LinkNode.prototype as PatchedLinkNodePrototype;
  if (prototype.__irkportalRelativeUrlSanitizerPatched) return;

  const payloadSanitizeUrl = prototype.sanitizeUrl;
  prototype.sanitizeUrl = function sanitizeUrl(url: string): string {
    return sanitizeRelativeOrPayloadUrl(url, (normalizedUrl) =>
      payloadSanitizeUrl.call(this, normalizedUrl),
    );
  };

  Object.defineProperty(prototype, "__irkportalRelativeUrlSanitizerPatched", {
    configurable: false,
    enumerable: false,
    value: true,
  });
}

export function RelativeSafeLinkFeatureClient(
  props: Parameters<typeof LinkFeatureClient>[0],
) {
  allowSafeRelativeUrls();
  return LinkFeatureClient(props);
}
