import { DEFAULT_SITE_HOST } from "./site-url";

const ALIAS = "/media/";
const NATIVE = "/api/media/file/";
const LOCAL_HOSTS = new Set([DEFAULT_SITE_HOST, `www.${DEFAULT_SITE_HOST}`, "localhost", "127.0.0.1", "[::1]"]);

export type MediaTarget = { kind: "unmanaged" } | { kind: "invalid" } | { kind: "managed"; filename: string; nativePath: string };

/** Detect route aliases even when Next normalizes encoded letters/separators after middleware. */
function normalizedRoutePath(pathname: string): string | null {
  let value = pathname;
  try {
    // Extra encoding layers are considered for detection only, never accepted as filenames.
    for (let pass = 0; pass < 4; pass++) {
      const decoded = decodeURIComponent(value);
      if (decoded === value) break;
      value = decoded;
    }
  } catch { return null; }
  if (value.includes("%")) return null;
  const segments: string[] = [];
  for (const segment of value.replace(/\\/g, "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") segments.pop(); else segments.push(segment);
  }
  return "/" + segments.join("/");
}

export function classifyMediaPath(pathname: string): MediaTarget {
  const normalized = normalizedRoutePath(pathname);
  if (normalized === null) return { kind: "invalid" };
  const decoded = decodeURIComponent(pathname);
  const candidates = [pathname, decoded, normalized].map(value => value.toLowerCase());
  const prefix = candidates.some(value => value === "/media" || value.startsWith(ALIAS)) ? ALIAS : candidates.some(value => value === "/api/media/file" || value.startsWith(NATIVE)) ? NATIVE : null;
  if (!prefix) return { kind: "unmanaged" };
  // Refuse ambiguous prefix encoding, traversal, nested path and mixed-case route variants.
  if (!pathname.startsWith(prefix) || decoded !== normalized) return { kind: "invalid" };
  const filename = decoded.slice(prefix.length);
  if (!filename || filename === "." || filename === ".." || /[/\\%\u0000-\u001f\u007f]/u.test(filename)) return { kind: "invalid" };
  return { kind: "managed", filename, nativePath: NATIVE + encodeURIComponent(filename) };
}

export function isAmbiguousOptimizerPath(pathname: string): boolean {
  const normalized = normalizedRoutePath(pathname);
  return pathname !== "/_next/image" && !!normalized && normalized.toLowerCase().startsWith("/_next/image");
}
export function classifyOptimizerSource(source: string): MediaTarget {
  try {
    const parsed = new URL(source, `https://${DEFAULT_SITE_HOST}`);
    const target = classifyMediaPath(parsed.pathname);
    if (target.kind === "unmanaged" || !LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) return { kind: "unmanaged" };
    if (parsed.username || parsed.password || parsed.search || parsed.hash || !["http:", "https:"].includes(parsed.protocol)) return { kind: "invalid" };
    // URL normalization may hide path traversal; never accept relative dot segments.
    if (/(?:^|\/)(?:\.{1,2}|%2e(?:%2e)?)(?:\/|$)/i.test(source) || source.includes("\\")) return { kind: "invalid" };
    return target;
  } catch { return { kind: "invalid" }; }
}

export function trustedMediaProbeUrl(nativePath: string, portValue: string | undefined): string | null {
  if (!portValue || !/^\d{1,5}$/.test(portValue)) return null;
  const port = Number(portValue);
  if (port < 1 || port > 65535) return null;
  const target = classifyMediaPath(nativePath);
  return target.kind === "managed" && target.nativePath === nativePath ? `http://127.0.0.1:${port}${nativePath}` : null;
}

/** Redirect destination comes only from validated deployment configuration, never request Host. */
export function trustedOptimizerRedirectUrl(params: URLSearchParams, configuredOrigin: string, portValue: string | undefined): URL | null {
  try {
    const origin = new URL(configuredOrigin);
    if (origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/") return null;
    const canonical = origin.protocol === "https:" && origin.hostname === DEFAULT_SITE_HOST && !origin.port;
    const local = origin.protocol === "http:" && (origin.hostname === "127.0.0.1" || origin.hostname === "localhost") && !!portValue && origin.port === portValue && !!trustedMediaProbeUrl("/api/media/file/check.png", portValue);
    if (!canonical && !local) return null;
    const url = new URL("/_next/image", origin.origin);
    url.search = params.toString();
    return url;
  } catch { return null; }
}