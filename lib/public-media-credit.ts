import { normalizePublicHttpsUrl } from "@/lib/contact-display";

/** SourceReference is upstream provenance, not a public URL field. Only a narrow
 * public HTTPS attribution link may cross the public serializer boundary.
 * Do not resolve/fetch this URL and do not expose credentials, tokens or local paths.
 */
export function publicMediaCreditUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const source = value.trim();
  if (!/^https:\/\//i.test(source) || /[\s\u0000-\u001f\u007f\\?#]/u.test(source) || /%(?:00|0a|0d|5c)/i.test(source)) return undefined;
  const safe = normalizePublicHttpsUrl(source);
  if (!safe) return undefined;
  const url = new URL(safe);
  const host = url.hostname.toLowerCase();
  // Public attribution sources are DNS names, never IP literals, private names,
  // or alternate service ports. Reject unknown/internal suffixes conservatively.
  const labels = host.split(".");
  if (url.port || labels.length < 2 || labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return undefined;
  const suffix = labels.at(-1)!;
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(suffix) || ["local", "localhost", "localdomain", "internal", "intranet", "lan", "home", "corp", "test", "invalid", "example", "onion", "arpa"].includes(suffix)) return undefined;
  return safe;
}