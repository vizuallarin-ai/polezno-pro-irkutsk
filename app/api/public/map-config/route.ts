import { publicMapKey } from "@/lib/public-map-config";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  // Never use NEXT_PUBLIC_* or a server routing/geocoding credential here.
  const key = publicMapKey(request, process.env.YANDEX_MAPS_BROWSER_KEY);
  return Response.json({ key }, {
    headers: { "Cache-Control": "private, no-store, max-age=0", "Vary": "Referer, Sec-Fetch-Site", "X-Robots-Tag": "noindex, nofollow" },
  });
}