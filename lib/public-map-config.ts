import { DEFAULT_SITE_HOST } from "./site-url";

export const PILOT_MAP_PATH = "/map/sekrety-karla-marksa-chast-1";

/** Public browser credential only. Referrer is a scope check, not authentication. */
export function publicMapKey(request: Request, key: string | undefined): string | null {
  if (!key || !/^[a-f0-9-]{36}$/i.test(key.trim())) return null;
  const referer = request.headers.get("referer");
  if (!referer || request.headers.get("sec-fetch-site") !== "same-origin") return null;
  try {
    const source = new URL(referer);
    const target = new URL(request.url);
    // Compare hostname, not forwarded headers; the browser origin is additionally
    // enforced by the provider's domain restriction.
    const allowed = source.protocol === "https:" && source.hostname === DEFAULT_SITE_HOST
      || source.protocol === "http:" && source.hostname === "localhost";
    if (!allowed || source.hostname !== target.hostname || source.port !== target.port ||
        source.pathname !== PILOT_MAP_PATH || source.username || source.password) return null;
    return key.trim();
  } catch { return null; }
}