import { draftMode } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/payload";
import { isEditorialRole, roleOf, type UserWithRole } from "@/payload/roles";

const COLLECTIONS = {
  articles: { slug: "articles", path: (slug: string) => `/explore/${slug}` },
  excursions: { slug: "excursions", path: (slug: string) => `/excursions/${slug}` },
  "business-services": { slug: "business-services", path: (slug: string) => `/business?previewService=${encodeURIComponent(slug)}` },
} as const;

const PRIVATE_NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(request: NextRequest) {
  const collection = request.nextUrl.searchParams.get("collection");
  const slug = request.nextUrl.searchParams.get("slug")?.trim();
  if (!collection || !(collection in COLLECTIONS) || !slug || slug.length > 160) {
    return NextResponse.json(
      { error: "Некорректный адрес предпросмотра." },
      { status: 400, headers: PRIVATE_NO_STORE },
    );
  }

  const payload = await getPayloadClient();
  const auth = await payload.auth({ headers: request.headers });
  const user = auth.user as UserWithRole | null;
  if (!user || !isEditorialRole(roleOf(user))) {
    return NextResponse.json(
      { error: "Войдите в Payload Admin для предпросмотра." },
      { status: 401, headers: PRIVATE_NO_STORE },
    );
  }

  const target = COLLECTIONS[collection as keyof typeof COLLECTIONS];
  const result = await payload.find({
    collection: target.slug,
    where: { slug: { equals: slug } },
    limit: 1,
    draft: true,
    overrideAccess: false,
    user,
  });
  if (!result.docs[0]) {
    return NextResponse.json(
      { error: "Материал не найден или недоступен." },
      { status: 404, headers: PRIVATE_NO_STORE },
    );
  }

  const preview = await draftMode();
  preview.enable();
  const view = request.nextUrl.searchParams.get("view");
  const destination = collection === "excursions" && view === "catalog"
    ? "/map?previewCatalog=excursions"
    : target.path(slug);
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.headers.set("Cache-Control", PRIVATE_NO_STORE["Cache-Control"]);
  return response;
}
