export function sanitizeRelativeSafeUrl(url: string, sanitizeExternalUrl: (url: string) => string): string {
  if (/^(?:\/(?!\/)|\.{1,2}\/|[?#])/.test(url)) return url;
  if (url.startsWith("//")) return `https:${url}`;
  return sanitizeExternalUrl(url);
}
