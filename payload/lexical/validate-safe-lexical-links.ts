import { isSafeRelativeLinkUrl } from "./safe-relative-url";

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(["https:", "http:", "mailto:", "tel:"]);

function isAllowedLinkUrl(value: string): boolean {
  const url = value.trim();
  if (!url || /[\u0000-\u0020\u007f]/.test(url)) return false;
  if (isSafeRelativeLinkUrl(url)) return true;

  try {
    const parsed = new URL(url);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol) &&
      (parsed.protocol === "mailto:" || parsed.protocol === "tel:" || !parsed.username && !parsed.password);
  } catch {
    return false;
  }
}

/** Returns the unsafe URLs stored in Lexical link/autolink nodes. */
export function findUnsafeLexicalLinkUrls(value: unknown): string[] {
  const unsafeUrls: string[] = [];
  const visited = new WeakSet<object>();

  const visit = (candidate: unknown): void => {
    if (!candidate || typeof candidate !== "object") return;
    if (visited.has(candidate)) return;
    visited.add(candidate);

    if (Array.isArray(candidate)) {
      for (const item of candidate) visit(item);
      return;
    }

    const node = candidate as Record<string, unknown>;
    if (node.type === "link" || node.type === "autolink") {
      const fields = node.fields;
      const fieldUrl = fields && typeof fields === "object"
        ? (fields as Record<string, unknown>).url
        : undefined;
      const rawUrl = typeof fieldUrl === "string" ? fieldUrl : node.url;
      if (typeof rawUrl !== "string" || !isAllowedLinkUrl(rawUrl)) {
        unsafeUrls.push(typeof rawUrl === "string" ? rawUrl : "");
      }
    }

    for (const child of Object.values(node)) visit(child);
  };

  visit(value);
  return unsafeUrls;
}
