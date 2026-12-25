import { getPublicHeadings } from "@/lib/public-headings-data";
import { ManagedHeadingsProvider } from "@/components/cms/managed-text";
import { AdminPreviewBridge } from "@/components/cms/admin-preview-bridge";
import { publicShareImage } from "@/lib/seo-metadata";
import type { Metadata, Viewport } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { FloatingContact } from "@/components/contact/floating-contact";
import { LenisProvider } from "@/components/layout/lenis-provider";
import { getNavigation } from "@/lib/navigation";
import { getSiteSettings } from "@/lib/site-settings";
import { contactsForDisplay } from "@/lib/contact-display";
import { getSiteUrl } from "@/lib/site-url";
import {
  organizationSchema,
  serializeJsonLd,
  websiteSchema,
} from "@/lib/jsonld";
import { BOOSTY_URL, TELEGRAM_URL } from "@/lib/site-links";
import "../globals.css";
import "@/components/analytics/consent-dock.css";

const siteUrl = getSiteUrl();
export const viewport: Viewport = { themeColor: "#1c7299" };

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = `${settings.projectName} - ${settings.footerTagline}`;
  const description = settings.metaDescription || settings.description;
  const image = publicShareImage(settings.ogImageUrl);

  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: `%s | ${settings.projectName}` },
    description,
    openGraph: {
      type: "website",
      locale: "ru_RU",
      url: siteUrl,
      siteName: settings.projectName,
      images: [{ url: image, width: 1200, height: 630, alt: settings.projectName }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    robots: { index: true, follow: true },
    verification: { google: "LLEp_6ENwdLy4ubS0_YoCB6e4J0xmz5IoGs2iJHrQTk", yandex: process.env.YANDEX_WEBMASTER_VERIFICATION },
  };
}

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [nav, settings, headings] = await Promise.all([
    getNavigation(),
    getSiteSettings(),
    getPublicHeadings(),
  ]);
  const contact = contactsForDisplay(settings.contact);
  const sameAs = [
    contact.telegram || TELEGRAM_URL,
    contact.boosty || BOOSTY_URL,
    contact.vk,
    contact.max,
  ].filter((v): v is string => Boolean(v));

  const orgSchema = organizationSchema({
    name: settings.projectName,
    description: settings.description,
    sameAs,
  });
  const siteSchema = websiteSchema({
    name: settings.projectName,
    description: settings.description,
  });

  return (
    <html lang="ru">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd([orgSchema, siteSchema]),
          }}
        />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:text-foreground focus:outline focus:outline-2 focus:outline-baikal"
        >
          Перейти к содержимому
        </a>
        <AdminPreviewBridge />
        <ManagedHeadingsProvider values={headings}>
        <LenisProvider>
          <div className="sh-public">
            <Header
              allLinks={nav.allLinks}
              projectName={settings.projectName}
              projectDescriptor={settings.projectDescriptor}
            />
            <main id="main-content" tabIndex={-1}>{children}</main>
            <Footer
              settings={settings}
              contact={contact}
              primaryLinks={nav.primaryLinks}
              moreLinks={nav.moreLinks}
            />
            <FloatingContact
              contact={contact}
              label={settings.leadSettings.contactCtaLabel}
            />
            <ScrollToTop />
          </div>
        </LenisProvider>
        </ManagedHeadingsProvider>
      </body>
    </html>
  );
}
