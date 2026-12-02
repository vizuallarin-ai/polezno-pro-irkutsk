const SAFE_ROOT_RELATIVE_URL = /^\/(?!\/)(?!.*[\\\u0000-\u0020\u007f]).*$/;
const SAFE_FRAGMENT_URL = /^#(?!.*[\\\u0000-\u0020\u007f]).*$/;

export function isSafeRelativeLinkUrl(url: string): boolean {
  if (!SAFE_ROOT_RELATIVE_URL.test(url) && !SAFE_FRAGMENT_URL.test(url)) {
    return false;
  }

  try {
    return new URL(url, "https://irkportal.invalid").origin === "https://irkportal.invalid";
  } catch {
    return false;
  }
}

export function sanitizeRelativeOrPayloadUrl(
  url: string,
  payloadSanitizeUrl: (url: string) => string,
): string {
  const normalizedUrl = url.trim();
  return isSafeRelativeLinkUrl(normalizedUrl)
    ? normalizedUrl
    : payloadSanitizeUrl(normalizedUrl);
}
