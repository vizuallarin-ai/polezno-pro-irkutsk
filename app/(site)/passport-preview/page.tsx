import { passportGallery } from "@/lib/passport-gallery";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPayloadClient } from "@/lib/payload";
import { isEditorialRole, roleOf, type UserWithRole } from "@/payload/roles";
import { PassportExperience, type PassportData } from "@/components/passport/passport-experience";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = { title: "Паспорт путешественника - закрытый просмотр", robots: { index: false, follow: false } };

type RecordData = Record<string, unknown>;
const records = (value: unknown): RecordData[] => Array.isArray(value) ? value.filter((x): x is RecordData => !!x && typeof x === "object") : [];
const text = (value: unknown): string => typeof value === "string" ? value : "";
const mediaRecord = (value: unknown): RecordData | null => value && typeof value === "object" ? value as RecordData : null;
const media = (value: unknown): string => text(mediaRecord(value)?.url);

export default async function PassportPreviewPage({ searchParams }: { searchParams: Promise<{ version?: string }> }) {
  const payload = await getPayloadClient();
  const requestHeaders = await headers();
  const { user } = await payload.auth({ headers: requestHeaders });
  if (!user || !isEditorialRole(roleOf(user as UserWithRole))) redirect("/admin/login?redirect=%2Fpassport-preview");
  const options = { overrideAccess: false, user, depth: 1, limit: 100, draft: true } as const;
  const [pages, partners, categories, photos] = await Promise.all([
    payload.find({ collection: "passport-pages", ...options }),
    payload.find({ collection: "partners", ...options }),
    payload.find({ collection: "passport-categories", ...options }),
    payload.find({ collection: "photos", where: { and: [{ isHomeHero: { equals: true } }, { category: { not_equals: "people" } }] }, limit: 1, depth: 1, overrideAccess: false, user }),
  ]);
  const pageDocs = records(pages.docs);
  const photo = records(photos.docs)[0];
  const defaultHero = photo ? media(photo.image) : "";
  const defaultCredit = photo ? { author: text(photo.authorName), sourceUrl: text(photo.sourceUrl), licenseText: text(photo.licenseText).replace(" - Creative Commons Attribution 4.0 International", "") } : { author: "", sourceUrl: "", licenseText: "" };
  const page = (key: string) => {
    const doc = pageDocs.find((x) => x.key === key) || {};
    const heroMedia = mediaRecord(doc.heroImage);
    const captionParts = text(heroMedia?.caption).split(" · ");
    return { gallery: passportGallery(doc.gallery,true), title: text(doc.title), summary: text(doc.summary), description: text(doc.description), rules: text(doc.rules), hero: text(heroMedia?.url), heroAlt: text(heroMedia?.alt), heroAuthor: captionParts[1] || "", heroSourceUrl: text(heroMedia?.sourceReference), heroLicenseText: captionParts.slice(2).join(" · "), purchaseText: text(doc.purchaseText), purchaseUrl: text(doc.purchaseUrl),
      routes: records(doc.routes).map((item) => ({ title: text(item.title), slug: text(item.slug), description: text(item.description), image: media(item.cover) || text(item.coverUrl), published: item.status === "published" })),
      places: records(doc.places).map((item) => {
        const photo = records(item.photos)[0];
        const image = mediaRecord(photo?.image);
        return { id: String(item.id), title: text(item.title), slug: text(item.slug), address: text(item.address), image: text(image?.url), imageAlt: text(image?.alt) || `Фотография: ${text(item.title)}` };
      }),
      articles: records(doc.articles).map((item) => { const cover = mediaRecord(item.coverImage); return { id: String(item.id), title: text(item.title), slug: text(item.slug), excerpt: text(item.excerpt), placeIds: Array.isArray(item.relatedPlaces) ? item.relatedPlaces.map((place) => typeof place === "object" && place ? String((place as RecordData).id) : String(place)) : [], image: text(cover?.url) || text(item.coverUrl), imageAlt: text(cover?.alt) || text(item.title), published: item._status === "published" && item.status === "published" }; }) };
  };
  const data: PassportData = {
    project: page("project"), adult: page("adult"), child: page("child"), hero: defaultHero, heroAlt: photo ? text(photo.imageAlt) : "Городская фотография Иркутска", heroAuthor: defaultCredit.author, heroSourceUrl: defaultCredit.sourceUrl, heroLicenseText: defaultCredit.licenseText,
    categories: records(categories.docs).map((x) => ({ id: String(x.id), name: text(x.name) })),
    partners: records(partners.docs).map((x) => ({ id: String(x.id), name: text(x.name), status: text(x.status), categoryId: typeof x.category === "object" && x.category ? String((x.category as RecordData).id) : String(x.category || ""), categoryName: typeof x.category === "object" && x.category ? text((x.category as RecordData).name) : "", description: text(x.description), address: text(x.address), adult: x.adult === true, child: x.child === true, stampConditions: text(x.stampConditions), benefits: text(x.benefits), benefitConditions: text(x.benefitConditions), url: text(x.url), logo: media(x.logo), stampImage: media(x.stampImage), stampLocation: text(x.stampLocation), openingHours: text(x.openingHours), latitude: typeof x.latitude === "number" ? x.latitude : undefined, longitude: typeof x.longitude === "number" ? x.longitude : undefined })),
  };
  const initialVersion = (await searchParams).version === "child" ? "child" : "adult";
  return <PassportExperience data={data} initialVersion={initialVersion} />;
}
