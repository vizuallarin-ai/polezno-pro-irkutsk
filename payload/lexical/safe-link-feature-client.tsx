"use client";

import { LinkFeatureClient, LinkNode } from "@payloadcms/richtext-lexical/client";
import { sanitizeRelativeSafeUrl } from "./relative-safe-link-node";

type LinkNodePrototypeWithInstallFlag = typeof LinkNode.prototype & {
  __irkportalRelativeUrlSanitizerInstalled?: true;
};

function installRelativeUrlSanitizer() {
  const prototype = LinkNode.prototype as LinkNodePrototypeWithInstallFlag;
  if (prototype.__irkportalRelativeUrlSanitizerInstalled) return;
  const sanitizeExternalUrl = prototype.sanitizeUrl;
  prototype.sanitizeUrl = function (url: string) {
    return sanitizeRelativeSafeUrl(url, (externalUrl) => sanitizeExternalUrl.call(this, externalUrl));
  };
  Object.defineProperty(prototype, "__irkportalRelativeUrlSanitizerInstalled", { value: true });
}

export function RelativeSafeLinkFeatureClient(props: Parameters<typeof LinkFeatureClient>[0]) {
  installRelativeUrlSanitizer();
  return LinkFeatureClient(props);
}
