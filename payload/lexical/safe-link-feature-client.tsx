"use client";

import {
  LinkFeatureClient,
  LinkNode,
} from "@payloadcms/richtext-lexical/client";
import type { ClientFeature } from "@payloadcms/richtext-lexical";
import { isSafeRelativeLinkUrl } from "./safe-relative-url";

class RelativeSafeLinkNode extends LinkNode {
  sanitizeUrl(url: string): string {
    const trimmedUrl = url.trim();
    return isSafeRelativeLinkUrl(trimmedUrl) ? trimmedUrl : super.sanitizeUrl(trimmedUrl);
  }
}

export function RelativeSafeLinkFeatureClient(props: Parameters<typeof LinkFeatureClient>[0]) {
  const provider = LinkFeatureClient(props);
  const sourceFeature = provider.feature;
  const withRelativeNode = (feature: ClientFeature<unknown>): ClientFeature<unknown> => ({
    ...feature,
    nodes: [
      ...(feature.nodes ?? []).filter((node) => node !== LinkNode),
      RelativeSafeLinkNode,
      {
        replace: LinkNode,
        with: (node: LinkNode) => new RelativeSafeLinkNode({
          id: node.getID(),
          fields: node.getFields(),
          key: node.getKey(),
        }),
        withKlass: RelativeSafeLinkNode,
      },
    ],
  });

  return {
    ...provider,
    feature: typeof sourceFeature === "function"
      ? (args: Parameters<typeof sourceFeature>[0]) => withRelativeNode(sourceFeature(args))
      : withRelativeNode(sourceFeature),
  };
}
