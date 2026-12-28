import {notFound} from "next/navigation";
import {buildPageMetadata} from "@/lib/seo-metadata";
import {getSiteSettings} from "@/lib/site-settings";
import {publicPlaces} from "@/lib/discovery";
import {PlaceDetail} from "@/components/places/place-detail";
type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const [places, settings] = await Promise.all([publicPlaces(), getSiteSettings()]);
  const place = places.find(item => item.slug === slug);
  if (!place) notFound();
  const photo = place.photos?.find(row => typeof row.image === "object")?.image;
  return buildPageMetadata({
    title: place.title, description: place.description || place.address,
    coverUrl: typeof photo === "object" ? photo.url : settings.ogImageUrl,
  }, place.title, settings, { path: `/places/${encodeURIComponent(slug)}` });
}

export default async function PlacePage({params}:Props){const {slug}=await params;return <PlaceDetail slug={slug}/>;}
