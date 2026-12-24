import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { DEFAULT_SITE_URL } from "@/lib/site-url";
import { classifyMediaPath, classifyOptimizerSource, trustedMediaProbeUrl } from "@/lib/media-file-barrier";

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

  if (pathname.startsWith("/media/")) {
    const target = classifyMediaPath(pathname);
    if (target.kind !== "managed" || target.filename.startsWith("pending-")) return deny();
    // Never serve upload storage via Next static routing. Payload owns access and byte streaming.
    const url = request.nextUrl.clone();
    url.pathname = target.nativePath;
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
        const allowed = result.status === 206;
        await result.body?.cancel();
        if (!allowed) return deny(result.status >= 500 ? 503 : 404);
      } catch { return deny(503); }
      const url = request.nextUrl.clone();
      url.searchParams.set("url", target.nativePath);
      const headers = new Headers(request.headers);
      headers.delete("authorization");
      headers.delete("cookie");
      return NextResponse.rewrite(url, { request: { headers } });
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/media/:path*",
    "/_next/image",
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
