import "../globals.css";
import type { ReactNode } from "react";
export default function TravelerLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="sh-public min-h-screen bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
