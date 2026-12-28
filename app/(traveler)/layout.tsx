import "../globals.css";
import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
export const metadata: Metadata = {
  manifest: "/my/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Мой Иркутск", statusBarStyle: "default" },
  icons: { apple: [{ url: "/my/apple-icon.png", sizes: "180x180", type: "image/png" }] },
};
export const viewport: Viewport = { themeColor: "#1c7299" };
export default function TravelerLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="sh-public min-h-screen bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
