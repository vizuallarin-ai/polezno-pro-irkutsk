import { publicTravelerCatalog } from "@/lib/traveler/catalog";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
/** Identical public projection for everyone. No query/body, credentials or personal list. */
export async function GET() {
  try {
    return Response.json(await publicTravelerCatalog(), { headers });
  } catch {
    return Response.json(
      { message: "Каталог временно недоступен." },
      { status: 503, headers },
    );
  }
}
