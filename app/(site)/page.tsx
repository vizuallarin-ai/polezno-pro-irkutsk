import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import SoftHeritageHomePage from "@/components/home/soft-heritage-home";
import { getSiteSettings } from "@/lib/site-settings";
import { absoluteTitle } from "@/lib/seo/title";
import { canonicalAlternate } from "@/lib/seo/canonical";

// The release is built against an empty disposable database, not the live publication set.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = `${settings.projectName} - ${settings.footerTagline}`;
  return sectionMetadata("/", {
    title: absoluteTitle(title),
    description: settings.metaDescription,
    alternates: canonicalAlternate("/"),
    openGraph: {
      title: settings.projectName,
      description: settings.description,
      url: "/",
    },
  }, settings.ogImageUrl);
}

export default SoftHeritageHomePage;
