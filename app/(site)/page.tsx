import type { Metadata } from "next";
import SoftHeritageHomePage from "@/components/home/soft-heritage-home";
import { getSiteSettings } from "@/lib/site-settings";
import { absoluteTitle } from "@/lib/seo/title";
import { canonicalAlternate } from "@/lib/seo/canonical";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = `${settings.projectName} - ${settings.footerTagline}`;
  return {
    title: absoluteTitle(title),
    description: settings.metaDescription,
    alternates: canonicalAlternate("/"),
    openGraph: {
      title: settings.projectName,
      description: settings.description,
      url: "/",
      ...(settings.ogImageUrl ? { images: [{ url: settings.ogImageUrl }] } : {}),
    },
  };
}

export default SoftHeritageHomePage;
