import { DEFAULT_SITE_URL } from "@/lib/site-url";
import { isValidSlug, isForbiddenPublicSlug } from "@/lib/slug";

export type ShareKind = "event" | "route" | "excursion" | "place";
export type PublicShareTarget = { kind: ShareKind; slug: string; title: string; publicDate?: string };
type SharePayload = { title: string; text?: string; url: string };
type ShareCapabilities = {
  share?: (payload: SharePayload) => Promise<void>;
  canShare?: (payload: SharePayload) => boolean;
  copy?: (url: string) => Promise<void>;
};
export type ShareOutcome = { state: "shared" | "copied" | "canceled" | "unavailable" } | { state: "manual"; url: string };

const prefixes: Record<ShareKind, string> = { event: "/events/", route: "/map/", excursion: "/excursions/", place: "/places/" };
function cleanPublicText(value: unknown, limit: number): string | undefined {
  if (typeof value !== "string" || value.length > limit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)) return undefined;
  const text = value.replace(/\s+/gu, " ").trim();
  return text || undefined;
}

/** Do not derive a share target from location.href, an ID, a private plan or a URL supplied by CMS.
 * A public page/catalog reader must authorize the target before rendering this control.
 * Preview and localhost must not share synthetic material on the production domain. */
export function publicSharePayload(target: PublicShareTarget, currentOrigin: string): SharePayload | null {
  if (currentOrigin !== DEFAULT_SITE_URL || !Object.hasOwn(prefixes, target.kind) ||
      typeof target.slug !== "string" || target.slug.length > 200 || target.slug.trim() !== target.slug ||
      !isValidSlug(target.slug) || isForbiddenPublicSlug(target.slug)) return null;
  const title = cleanPublicText(target.title, 500);
  if (!title) return null;
  const text = target.kind === "event" ? cleanPublicText(target.publicDate, 180) : undefined;
  return { title, ...(text ? { text } : {}), url: DEFAULT_SITE_URL + prefixes[target.kind] + target.slug };
}

function canceled(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

/** Called only from the actual button activation. A canceled chooser is not
 * an error or permission to write to the clipboard. */
export async function sharePublicTarget(target: PublicShareTarget, currentOrigin: string, capabilities: ShareCapabilities): Promise<ShareOutcome> {
  const payload = publicSharePayload(target, currentOrigin);
  if (!payload) return { state: "unavailable" };
  let canShare = !!capabilities.share;
  try {
    if (canShare && capabilities.canShare) canShare = capabilities.canShare(payload);
  } catch { canShare = false; }
  if (canShare && capabilities.share) {
    try {
      await capabilities.share(payload);
      return { state: "shared" };
    } catch (error) {
      if (canceled(error)) return { state: "canceled" };
      // The chooser failed; copy if the browser still grants permission.
    }
  }
  if (capabilities.copy) {
    try {
      await capabilities.copy(payload.url);
      return { state: "copied" };
    } catch { /* Explicit, selectable manual fallback below. */ }
  }
  return { state: "manual", url: payload.url };
}