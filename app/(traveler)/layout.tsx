import "../globals.css";
import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import {getSiteSettings} from "@/lib/site-settings";
import {getPublicHeadings} from "@/lib/public-headings-data";
import {ManagedHeadingsProvider} from "@/components/cms/managed-text";
import {TravelerShellHeader} from "@/components/traveler/traveler-shell-header";
import styles from "@/components/traveler/traveler.module.css";
export const metadata: Metadata = {
  manifest: "/my/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Мой Иркутск", statusBarStyle: "default" },
  icons: { apple: [{ url: "/my/apple-icon.png", sizes: "180x180", type: "image/png" }] },
};
export const viewport: Viewport = { themeColor: "#1c7299" };
export default async function TravelerLayout({ children }: { children: ReactNode }) {
  const [settings,headings]=await Promise.all([getSiteSettings(),getPublicHeadings()]);
  return (
    <html lang="ru">
      <body className="sh-public min-h-screen bg-background text-foreground antialiased">
        <ManagedHeadingsProvider values={headings}><div className={styles.page}><a className={styles.skip} href="#traveler-content">Перейти к содержимому</a><TravelerShellHeader projectName={settings.projectName}/><div id="traveler-content" tabIndex={-1}>{children}</div></div></ManagedHeadingsProvider>
      </body>
    </html>
  );
}
