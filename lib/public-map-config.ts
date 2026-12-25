import { DEFAULT_SITE_HOST } from "./site-url";

export const PILOT_MAP_PATH = "/map/sekrety-karla-marksa-chast-1";
const CANONICAL_ORIGIN = "https://" + DEFAULT_SITE_HOST;
// Next constructs Request.url using its listener behind this exact nginx proxy.
const INTERNAL_CANONICAL_HTTP = "http://localhost:3001";
const INTERNAL_CANONICAL_HTTPS = "https://localhost:3001";

/** Public browser credential only. Referrer is a scope check, not authentication. */
export function publicMapKey(request: Request, key: string | undefined): string | null {
  if (!key || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key.trim())) return null;
  const referer = request.headers.get("referer");
  if (!referer || request.headers.get("sec-fetch-site") !== "same-origin") return null;
  try {
    const source = new URL(referer);
    const target = new URL(request.url);
    if (source.pathname !== PILOT_MAP_PATH || source.username || source.password || source.hash ||
        target.username || target.password || target.pathname !== "/api/public/map-config" || target.search || target.hash) return null;
    // Exact raw authority/path also excludes normalized explicit default ports,
    // dot segments and encoded alternative paths. Query is allowed but not used.
    if (referer !== source.origin + PILOT_MAP_PATH + source.search) return null;
    const host = request.headers.get("host")?.toLowerCase();
    const forwardedHost = request.headers.get("x-forwarded-host")?.toLowerCase();
    const forwardedProto = request.headers.get("x-forwarded-proto");
    if ((forwardedHost && forwardedHost !== source.host) ||
        (forwardedProto && forwardedProto !== source.protocol.slice(0, -1))) return null;
    if (source.origin === CANONICAL_ORIGIN) {
      if (host && host !== DEFAULT_SITE_HOST) return null;
      const directCanonical = target.origin === CANONICAL_ORIGIN;
      // Next 16.4.6 attachRequestMeta uses X-Forwarded-Proto to construct its
      // internal URL, so nginx HTTPS appears as https://localhost:3001.
      const knownProxy = host === DEFAULT_SITE_HOST && (
        target.origin === INTERNAL_CANONICAL_HTTP ||
        (target.origin === INTERNAL_CANONICAL_HTTPS && forwardedProto === "https"));
      if (!directCanonical && !knownProxy) return null;
    } else {
      // Local development only; no cross-origin port/scheme switch or forged
      // canonical Host. Forwarded headers alone never establish authority.
      if (source.protocol !== "http:" || source.hostname !== "localhost" ||
          target.origin !== source.origin || (host && host !== source.host)) return null;
    }
    return key.trim();
  } catch { return null; }
}