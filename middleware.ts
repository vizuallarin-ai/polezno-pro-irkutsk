import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { DEFAULT_SITE_URL, getSiteUrl } from "@/lib/site-url";
import { classifyMediaPath, isAmbiguousOptimizerPath, classifyOptimizerSource, trustedMediaProbeUrl, trustedOptimizerRedirectUrl } from "@/lib/media-file-barrier";

const CANONICAL_HOST = new URL(DEFAULT_SITE_URL).host;
const deny = (status = 404) => new NextResponse("Not Found", { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (host === `www.${CANONICAL_HOST}`) {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.host = CANONICAL_HOST;
    url.port = "";
    return NextResponse.redirect(url, 308);
  }

  // Match before Next static routing can decode an encoded media prefix or separator.
  const media = classifyMediaPath(pathname);
  if (media.kind === "invalid" || isAmbiguousOptimizerPath(pathname)) return deny();
  if (media.kind === "managed" && pathname.startsWith("/media/")) {
    if (media.filename.startsWith("pending-")) return deny();
    // Never serve upload storage via Next static routing. Payload owns access and byte streaming.
    const url = request.nextUrl.clone();
    url.pathname = media.nativePath;
    return NextResponse.rewrite(url);
  }

  if (pathname === "/_next/image") {
    const sources = request.nextUrl.searchParams.getAll("url");
    if (sources.length !== 1) return deny();
    const target = classifyOptimizerSource(sources[0]);
    if (target.kind === "invalid") return deny();
    if (target.kind === "managed") {
      if (target.filename.startsWith("pending-")) return deny();
      // Probe native ACL anonymously on a trusted fixed loopback origin before *each* optimizer cache lookup.
      // Runtime port is server configuration, never the incoming Host or external source URL.
      const probe = trustedMediaProbeUrl(target.nativePath, process.env.PORT);
      if (!probe) return deny(503);
      try {
        const result = await fetch(probe, { method: "GET", headers: { Range: "bytes=0-0" }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2000) });
        if (result.status !== 206) {
          void result.body?.cancel().catch(() => undefined);
          return deny(result.status >= 500 ? 503 : 404);
        }
        // Drain the single authorized byte; awaiting cancellation of a cloned stream can stall.
        if ((await result.arrayBuffer()).byteLength !== 1) return deny(503);
      } catch { return deny(503); }
      // A same-path middleware rewrite recursively re-enters the optimizer. Redirect
      // alternate source spellings to the canonical native path, without cache freshness.
      // The resulting canonical optimizer request is independently gated again.
      if (sources[0] !== target.nativePath) {
        const params = new URLSearchParams(request.nextUrl.searchParams);
        params.set("url", target.nativePath);
        const redirect = trustedOptimizerRedirectUrl(params, getSiteUrl(), process.env.PORT);
        if (!redirect) return deny(503);
        return NextResponse.redirect(redirect, { status: 307, headers: {
          "Cache-Control": "private, no-store, max-age=0",
        } });
      }
      const headers = new Headers(request.headers);
      headers.delete("authorization");
      headers.delete("cookie");
      return NextResponse.next({ request: { headers } });
    }
  }
  return NextResponse.next();
}

export const config = {
  // Skip only unambiguous immutable Next chunk paths. Encoded, dotted directory or
  // otherwise unusual paths still pass through the guard before static routing.
  matcher: ["/((?!_next/static/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+$).*)"],
};