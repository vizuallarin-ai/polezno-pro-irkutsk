import "../globals.css";
import type { ReactNode } from "react";
import type { Viewport } from "next";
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
